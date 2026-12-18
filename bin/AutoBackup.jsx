// autoBackup.js - sends localStorage to the local /__backup endpoint after every change
let timer;

function send() {
  try {
    const data = Object.fromEntries(Object.entries(localStorage));
    // Never overwrite a good backup with an empty one
    if (Object.keys(data).length === 0) return;
    fetch('/__backup', { method: 'POST', body: JSON.stringify(data) }).catch(() => {});
  } catch (e) {
    // ignore backup errors so they never break the app
  }
}

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(send, 2000); // wait 2s after the last change
}

const origSet = Storage.prototype.setItem;
Storage.prototype.setItem = function (k, v) {
  origSet.call(this, k, v);
  if (this === localStorage) schedule();
};

const origRemove = Storage.prototype.removeItem;
Storage.prototype.removeItem = function (k) {
  origRemove.call(this, k);
  if (this === localStorage) schedule();
};

send(); // also back up on every page load