// Open the selected game from a gallery image without stopping at the console menu.
const consoleGames = new Map([
  ['cricket', 'Cricket'],
  ['snake', 'Snake Game'],
  ['crate-push', 'Crate Push'],
  ['tank-battle', 'Tank Battle'],
]);
const requestedGame = consoleGames.get(new URLSearchParams(location.search).get('game'));

if (requestedGame) {
  let selected = false;
  const observer = new MutationObserver(() => {
    if (!selected) {
      const choice = document.querySelector(`button[aria-label="Load ${requestedGame}"]`);
      if (choice) {
        selected = true;
        choice.click();
      }
      return;
    }

    const start = document.querySelector('.game-ready .lcd-primary');
    if (start) {
      observer.disconnect();
      start.click();
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
  window.addEventListener('pagehide', () => observer.disconnect(), { once: true });
}
