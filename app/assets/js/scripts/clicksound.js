/**
 * Sonido suave al apretar botones. Se genera por código: no usa archivos de audio.
 */
(() => {
    const CLICKABLE = 'button, a[href], input[type="checkbox"], input[type="radio"], .toggleSwitch'
    let audio = null
    let last = 0

    function playClick(){
        audio = audio || new AudioContext()
        const now = audio.currentTime
        const osc = audio.createOscillator()
        const gain = audio.createGain()
        osc.type = 'triangle'
        osc.frequency.setValueAtTime(520, now)
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.07)
        gain.gain.setValueAtTime(0.0001, now)
        gain.gain.exponentialRampToValueAtTime(0.12, now + 0.008)
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09)
        osc.connect(gain).connect(audio.destination)
        osc.start(now)
        osc.stop(now + 0.1)
    }

    // En fase de captura, para que suene aunque el botón detenga el evento.
    document.addEventListener('click', event => {
        const target = event.target
        if(!(target instanceof Element)) return
        if(!target.closest(CLICKABLE) && getComputedStyle(target).cursor !== 'pointer') return
        // Un interruptor genera dos clics seguidos (etiqueta y casilla): suena una sola vez.
        if(event.timeStamp - last < 60) return
        last = event.timeStamp
        playClick()
    }, true)
})()
