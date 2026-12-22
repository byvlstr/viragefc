#!/usr/bin/env python3
"""Turns the output of read_plan.py into the plan.json of a stadium.

usage: plan_to_game.py blocks.json src/stadiums/<city>/plan.json ['{"12": "Loges", "31": null}']

The last argument corrects names by block number; null removes a block that is not a stand.
"""
import json
import sys


def main(source_path, plan_path, corrections_json='{}'):
    with open(source_path, encoding='utf-8') as file:
        blocks = json.load(file)
    corrections = {int(index): name for index, name in json.loads(corrections_json).items()}

    plan = []
    for block in blocks:
        name = corrections.get(block['index'], block['name'])
        if name is None:
            continue
        if name.isalpha() and len(name) > 2:
            name = name.capitalize()
        flat_outline = [value for point in block['outline'] for value in point]
        plan.append([name, flat_outline])

    lines = ',\n'.join('  ' + json.dumps(block, ensure_ascii=False) for block in plan)
    with open(plan_path, 'w', encoding='utf-8') as file:
        file.write(f'[\n{lines}\n]\n')
    print(f'{len(plan)} blocks')


if __name__ == '__main__':
    if len(sys.argv) not in (3, 4):
        sys.exit(__doc__)
    main(*sys.argv[1:])
