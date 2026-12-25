// A beat thirty times a second from a worker. A page that is not in front gets no animation frames and its own timers run once a second,
// but a worker's timer is left alone: with this a two-player game goes on while one of the two looks at another window (main.js).
setInterval(() => postMessage(0), 33);
