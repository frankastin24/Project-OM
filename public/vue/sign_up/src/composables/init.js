const init = () => {
    store.audioContext = new AudioContext();
}

const startUIClock = () => {
    const tick = () => {
        if (store.clock.isPlaying) {
            store.clock.currentSongTime = store.audioContext.currentTime;
        }
        requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
}

export { init, startUIClock }