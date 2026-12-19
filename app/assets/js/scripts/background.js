/**
 * Background video. The page is black until the video starts. If the video cannot
 * be loaded, the background image is used instead.
 */
const bgVideo = document.getElementById('bgVideo')

bgVideo.play().catch(() => {})

bgVideo.addEventListener('error', () => {
    console.error('Background video failed to load.', bgVideo.error)
    bgVideo.remove()
    document.body.style.backgroundImage = `url('assets/images/backgrounds/${document.body.getAttribute('bkid')}.jpg')`
})
