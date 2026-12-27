/**
 * The back button of the phone closes what is open, one step at a time, instead of leaving the site.
 *
 * Each open panel is a layer with its own entry in the history of the browser. The two are brought
 * together after each change, whoever made it: the back button, or the buttons of the page.
 */
const layers = [];
/** The browser is going back because the page asked for it. */
let isMoving = false;
let isWaiting = false;

const historyDepth = () => history.state?.depth ?? 0;

function matchHistory() {
  isWaiting = false;
  if (isMoving) return;
  const extra = historyDepth() - layers.length;
  if (extra > 0) {
    isMoving = true;
    history.go(-extra);
  }
  for (let depth = historyDepth() + 1; extra < 0 && depth <= layers.length; depth++) {
    history.pushState({ depth }, '');
  }
}

/** Later: a panel is often closed just before another one opens. */
function matchHistoryLater() {
  if (isWaiting) return;
  isWaiting = true;
  setTimeout(matchHistory);
}

/**
 * Adds a layer, that the back button closes with `close`. Returns the function to call when the
 * layer is closed in another way.
 */
export function openLayer(close) {
  const layer = { close };
  layers.push(layer);
  matchHistoryLater();
  return () => {
    const index = layers.indexOf(layer);
    if (index < 0) return;
    layers.splice(index, 1);
    matchHistoryLater();
  };
}

export function setUpBackButton() {
  addEventListener('popstate', () => {
    if (isMoving) {
      isMoving = false;
    } else {
      // Closing a panel can open the one it came from, which stays.
      for (const layer of layers.splice(historyDepth()).reverse()) layer.close();
    }
    matchHistoryLater();
  });
  // After a reload the history is still deep, but nothing is open.
  matchHistory();
}
