#!/usr/bin/env python3
"""Reads the picture of a ticketing plan: scale, block outlines and block names.

usage: read_plan.py plan.png blocks.json check.png

The scale comes from the white lines of the pitch (105 x 68 m). Look at check.png afterwards:
  green  name read with confidence
  red    name to check
  blue   block without a name
Each block shows its number, which plan_to_game.py uses for corrections.

Needs: opencv-python-headless, numpy, scipy, pytesseract, and the tesseract program.
"""
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor

import cv2
import numpy as np
import pytesseract
from scipy import ndimage

PITCH_LENGTH = 105
PITCH_WIDTH = 68
# Fill colour of the blocks, in BGR.
BLOCK_COLOR = np.array([229, 228, 228])
MIN_BLOCK_PIXELS = 60
MIN_BLOCK_AREA = 90
MIN_CONFIDENCE = 70
LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'


def largest_label(mask):
    labels, _ = ndimage.label(mask)
    return labels == np.argmax(np.bincount(labels.ravel())[1:]) + 1


def group_close(values):
    """Averages the runs of neighbouring pixels."""
    groups = []
    for value in values:
        if groups and value - groups[-1][-1] <= 2:
            groups[-1].append(value)
        else:
            groups.append([value])
    return [float(np.mean(group)) for group in groups]


def find_pitch(pixels):
    """[left, right, top, bottom] of the pitch lines."""
    # When lines cross the whole pitch they cut the grass in pieces: join them for a second try.
    return search_pitch(pixels, 0) or search_pitch(pixels, 3)


def search_pitch(pixels, joining):
    """Goal lines and touchlines: the most symmetrical pair with the proportions of a pitch."""
    blue, green, red = pixels[:, :, 0], pixels[:, :, 1], pixels[:, :, 2]
    grass = (green > red + 18) & (green > blue + 18)
    if joining:
        grass = ndimage.binary_closing(grass, iterations=joining)
    grass = largest_label(grass)
    rows, columns = np.where(ndimage.binary_closing(grass, iterations=3))
    left, right, top, bottom = columns.min(), columns.max(), rows.min(), rows.max()
    width, height = right - left, bottom - top

    white = pixels.min(2) > 128
    white[:top] = white[bottom:] = 0
    white[:, :left] = white[:, right:] = 0
    per_column = white[top:bottom].sum(0)
    per_row = white[:, left:right].sum(1)
    margin = 8
    xs = np.where(per_column > 0.56 * height)[0]
    ys = np.where(per_row > 0.56 * width)[0]
    xs = group_close(xs[(xs > left + margin) & (xs < right - margin)])
    ys = group_close(ys[(ys > top + margin) & (ys < bottom - margin)])
    xs = xs or [left + margin, right - margin]
    ys = ys or [top + margin, bottom - margin]
    middle_x, middle_y = (left + right) / 2, (top + bottom) / 2
    xs = sorted(set(xs + [2 * middle_x - x for x in xs]))
    ys = sorted(set(ys + [2 * middle_y - y for y in ys]))

    best, best_error = None, None
    for x0 in xs:
        for x1 in xs:
            for y0 in ys:
                for y1 in ys:
                    if x1 - x0 < 0.75 * width or y1 - y0 < 0.7 * height:
                        continue
                    ratio = (x1 - x0) / (y1 - y0) / (PITCH_LENGTH / PITCH_WIDTH)
                    error = (
                        abs(ratio - 1) * 3
                        + abs((x0 + x1) / 2 - middle_x) / width
                        + abs((y0 + y1) / 2 - middle_y) / height
                        - 0.15 * (x1 - x0) / width
                    )
                    if best is None or error < best_error:
                        best, best_error = (x0, x1, y0, y1), error
    return best


def find_letters(pixels, pitch):
    """Dark grey marks the size of a letter. Returns their boxes and their mask."""
    x0, x1, y0, y1 = (int(value) for value in pitch)
    saturation = pixels.max(2) - pixels.min(2)
    dark = (pixels.mean(2) < 150) & (saturation < 22)
    dark[y0 - 4 : y1 + 4, x0 - 4 : x1 + 4] = 0
    labels, _ = ndimage.label(dark, np.ones((3, 3)))
    boxes = []
    mask = np.zeros_like(dark)
    for index, area in enumerate(ndimage.find_objects(labels)):
        height = area[0].stop - area[0].start
        width = area[1].stop - area[1].start
        is_letter = 7 <= height <= 24 and 2 <= width <= 26
        is_fragment = 2 <= height < 7 and width <= 8
        if is_letter:
            boxes.append((area[1].start, area[0].start, area[1].stop, area[0].stop))
        if is_letter or is_fragment:
            mask[area][labels[area] == index + 1] = 1
    return boxes, mask


def find_blocks(pixels, letter_mask):
    """Outlines of the light grey areas, once the holes made by the letters are filled."""
    background = np.abs(pixels - BLOCK_COLOR).max(2) <= 3
    labels, count = ndimage.label(background)
    sizes = np.bincount(labels.ravel())
    for index in np.where(sizes < MIN_BLOCK_PIXELS)[0]:
        labels[labels == index] = 0
        sizes[index] = 0

    # Letters eat into the blocks: give their pixels back to the closest one.
    around = ndimage.binary_dilation(letter_mask, iterations=2) & ~background
    distance, (near_y, near_x) = ndimage.distance_transform_edt(labels == 0, return_indices=True)
    filled = labels.copy()
    returned = around & (distance <= 9)
    filled[returned] = labels[near_y[returned], near_x[returned]]

    blocks = []
    for index in range(1, count + 1):
        if sizes[index] < MIN_BLOCK_PIXELS:
            continue
        area = ndimage.find_objects((filled == index).astype(int))[0]
        area = tuple(slice(max(0, side.start - 3), side.stop + 3) for side in area)
        mask = np.pad(ndimage.binary_fill_holes(filled[area] == index), 9)
        mask = ndimage.binary_closing(mask, iterations=6)
        mask = ndimage.binary_opening(mask, iterations=1)[9:-9, 9:-9]
        contours, _ = cv2.findContours(
            mask.astype('uint8'), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE
        )
        if not contours:
            continue
        contour = max(contours, key=cv2.contourArea)
        size = cv2.contourArea(contour)
        if size < MIN_BLOCK_AREA:
            continue
        contour = contour + np.array([area[1].start, area[0].start])
        moments = cv2.moments(contour)
        centre = [moments['m10'] / moments['m00'], moments['m01'] / moments['m00']]
        blocks.append(
            {
                'outline': cv2.approxPolyDP(contour, 1.4, True)[:, 0, :].astype(float).tolist(),
                'area': size,
                'centre': centre,
                'name': '',
                'confidence': None,
                'contour': contour,
            }
        )
    return blocks


def group_words(letters):
    """Joins the letters that follow each other on a line."""
    words = []
    for left, top, right, bottom in sorted(letters):
        for word in words:
            gap = left - word[2]
            overlap = min(bottom, word[3]) - max(top, word[1])
            if -6 < gap <= 7 and overlap > 0.5 * min(bottom - top, word[3] - word[1]):
                word[1] = min(word[1], top)
                word[2] = max(word[2], right)
                word[3] = max(word[3], bottom)
                break
        else:
            words.append([left, top, right, bottom])
    return words


def read_word(image, letter_mask, box):
    """Reads a word three times in different ways and keeps the most trusted answer."""
    left, top, right, bottom = box
    area = (slice(top, bottom), slice(left, right))
    ink = ndimage.binary_dilation(letter_mask[area], iterations=1)
    gray = image[area].min(2).astype(int)
    canvas = np.full((bottom - top + 16, right - left + 20), 255, 'uint8')
    canvas[8:-8, 10:-10] = np.where(ink, np.clip((gray - 85) * 255 // 143, 0, 255), 255)
    canvas = cv2.resize(canvas, None, fx=4, fy=4, interpolation=cv2.INTER_CUBIC)

    votes = {}
    for mode in (7, 8, 10 if right - left < 18 else 13):
        result = pytesseract.image_to_data(
            canvas,
            config=f'--oem 1 --psm {mode} -c tessedit_char_whitelist={LETTERS}',
            output_type=pytesseract.Output.DICT,
        )
        for text, confidence in zip(result['text'], result['conf']):
            if text.strip():
                votes.setdefault(text.strip(), []).append(float(confidence))
    if not votes:
        return '', 0
    best = max(votes, key=lambda text: sum(votes[text]))
    return best, sum(votes[best]) / 3


def assign_words(boxes, texts, blocks):
    """A word names the block that contains it; a second word goes to an unnamed neighbour."""
    words = []
    for box, (text, confidence) in zip(boxes, texts):
        if not text:
            continue
        centre = ((box[0] + box[2]) / 2, (box[1] + box[3]) / 2)
        inside = sorted(
            (
                (cv2.pointPolygonTest(block['contour'].astype('float32'), centre, True), index)
                for index, block in enumerate(blocks)
            ),
            reverse=True,
        )
        words.append(
            {
                'text': text,
                'confidence': round(confidence),
                'centre': centre,
                'height': box[3] - box[1],
                'candidates': inside[:4],
                'block': inside[0][1] if inside[0][0] > -1 else None,
            }
        )

    per_block = {}
    for word in words:
        if word['block'] is not None:
            per_block.setdefault(word['block'], []).append(word)
    for index, block_words in per_block.items():
        x, y = blocks[index]['centre']
        block_words.sort(key=lambda w: abs(w['centre'][0] - x) + abs(w['centre'][1] - y))
        main = block_words[0]
        for word in block_words[1:]:
            is_other_line = abs(word['centre'][1] - main['centre'][1]) > 4
            if is_other_line or word['candidates'][0][0] < 4:
                word['block'] = None

    named = {word['block'] for word in words}
    for word in words:
        if word['block'] is not None:
            continue
        for depth, index in word['candidates']:
            if depth > -14 and index not in named:
                word['block'] = index
                named.add(index)
                break
    return words


def name_blocks(blocks, words):
    """Names the blocks, and fixes letters taken for digits when the other names are numbers.

    Returns the list of (read, corrected) names.
    """
    per_block = {}
    for word in sorted(words, key=lambda w: w['centre'][0]):
        if word['block'] is not None and word['height'] >= 8:
            per_block.setdefault(word['block'], []).append(word)
    names = {
        index: (' '.join(w['text'] for w in group), min(w['confidence'] for w in group))
        for index, group in per_block.items()
    }
    number_share = sum(name.isdigit() for name, _ in names.values()) / max(1, len(names))
    to_digits = str.maketrans('OQDILZSBGT', '0001125867')
    to_letters = str.maketrans('015826', 'OISBZG')

    corrections = []
    for index, (read, confidence) in names.items():
        name = read
        is_mixed = re.fullmatch(r'[A-Z]?\d*[A-Z0-9]*', name) and not name.isdigit()
        is_mostly_digits = sum(letter.isdigit() for letter in name) >= len(name) / 2
        is_real_prefix = re.fullmatch(r'[LP]\d+', name)
        if is_mixed and number_share > 0.6 and is_mostly_digits and not is_real_prefix:
            name = name.translate(to_digits)
        if number_share < 0.3 and name.isdigit():
            name = name.translate(to_letters)
            confidence = min(confidence, 40)
        if name != read:
            corrections.append((read, name))
            confidence = min(confidence, 60)
        blocks[index]['name'] = name
        blocks[index]['confidence'] = confidence

    if number_share > 0.6:
        flag_duplicates(blocks)
    return corrections


def flag_duplicates(blocks):
    """The same number twice is suspicious, unless the whole plan repeats its numbers."""
    numbers = [int(block['name']) for block in blocks if block['name'].isdigit()]
    duplicates = {number for number in numbers if numbers.count(number) > 1}
    if len(duplicates) >= len(numbers) * 0.2:
        return
    for block in blocks:
        if block['name'].isdigit() and int(block['name']) in duplicates:
            block['confidence'] = min(block['confidence'], 50)


def draw_check(image, blocks, path):
    for index, block in enumerate(blocks):
        confidence = block['confidence']
        if confidence is None:
            color = (230, 120, 0)
        else:
            color = (60, 60, 230) if confidence < MIN_CONFIDENCE else (60, 160, 40)
        cv2.polylines(image, [np.array(block['outline'], int)], True, color, 1)
        position = (int(block['centre'][0]) - 14, int(block['centre'][1]) - 10)
        label = f"{index}:{block['name'] or '?'}"
        cv2.putText(image, label, position, 0, 0.36, color, 1, cv2.LINE_AA)
    cv2.imwrite(path, image)


def main(plan_path, json_path, check_path):
    image = cv2.imread(plan_path)
    if image is None:
        sys.exit(f'Cannot read {plan_path}')
    pixels = image.astype(int)
    pitch = find_pitch(pixels)
    if pitch is None:
        sys.exit('The lines of the pitch were not found')
    x0, x1, y0, y1 = pitch
    scale_x, scale_y = (x1 - x0) / PITCH_LENGTH, (y1 - y0) / PITCH_WIDTH
    centre_x, centre_y = (x0 + x1) / 2, (y0 + y1) / 2

    letters, letter_mask = find_letters(pixels, pitch)
    blocks = find_blocks(pixels, letter_mask)
    boxes = group_words(letters)
    with ThreadPoolExecutor(4) as pool:
        texts = list(pool.map(lambda box: read_word(image, letter_mask, box), boxes))
    corrections = name_blocks(blocks, assign_words(boxes, texts, blocks))

    draw_check(image.copy(), blocks, check_path)
    result = [
        {
            'index': index,
            'name': block['name'],
            'confidence': block['confidence'],
            'outline': [
                [round((x - centre_x) / scale_x, 2), round((y - centre_y) / scale_y, 2)]
                for x, y in block['outline']
            ],
        }
        for index, block in enumerate(blocks)
    ]
    with open(json_path, 'w', encoding='utf-8') as file:
        json.dump(result, file, ensure_ascii=False, indent=1)

    to_check = [
        (index, block['name'], round(block['confidence']))
        for index, block in enumerate(blocks)
        if block['confidence'] is not None and block['confidence'] < MIN_CONFIDENCE
    ]
    print(f'scale: {scale_x:.2f} x {scale_y:.2f} pixels per metre')
    print(f"{len(blocks)} blocks, {sum(bool(block['name']) for block in blocks)} with a name")
    print(f'to check: {to_check}')
    print(f'corrected: {corrections}')


if __name__ == '__main__':
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
