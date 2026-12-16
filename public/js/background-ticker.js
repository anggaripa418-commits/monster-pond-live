// Wake the game when its browser window stops receiving animation frames.
self.addEventListener('message', ({ data: interval }) => {
  setInterval(() => self.postMessage(null), interval);
}, { once: true });
