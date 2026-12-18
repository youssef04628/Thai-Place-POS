let timer;

function send() {
  const data = Object.fromEntries(Object.entries(localStorage));
  fetch('/__backup', { method: 'POST', body: JSON.stringify(data) }).catch(() => {});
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