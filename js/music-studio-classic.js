// Beatnik Studio Classic - Modern Web Implementation
// Based on 1998 Beatnik RMF (Rich Music Format) WebTV Demo Page
let player = null, isReady = false, currentLead = 0, currentSongData = null, currentSongName = 'rmf/hyperactive.rmf';
const DEFAULT_SONG = 'rmf/hyperactive.rmf';
const TELL_ME_RMF = 'rmf/tell-me-about.rmf';
const TELL_ME_WAV = 'tell-me-about-rate19000.wav';
let tellMeAudio = null, tellMeRmfData = null;
const soundbankCache = {};

const musicalParts = { lead: [6, 7], bass: [1, 2], rhythm: [4], beat: [3, 10] };
const leads = [
    { name: 'original', programNo: -1 },
    { name: 'accordion', programNo: 21 },
    { name: 'piano', programNo: 0 },
    { name: 'flute', programNo: 75 }
];

let originalLeadPrograms = {}, originalsCaptured = false;
const trackStates = {
    lead: { muted: false, soloed: false },
    bass: { muted: false, soloed: false },
    rhythm: { muted: false, soloed: false },
    beat: { muted: false, soloed: false }
};

let echoMuted = false, outputGainLevel = 0.90;
let beatnikRmfData = null, effectPlayingUntil = 0;

let audioscopeCtx = null, audioscopeAnimationId = null, leftDataArray = null, rightDataArray = null, audioscopeGain = 1;

const elements = {};
const elementIds = ['loadingOverlay', 'clickToStart', 'statusDot', 'statusText', 'soundbankSelect', 'leadInstruments', 'echoCheckbox', 'tellMeImg', 'audioscopeCanvas'];

function captureOriginalPrograms() {
    if (!player || originalsCaptured) return;
    for (let ch = 0; ch < 16; ch++) {
        const prog = player.getProgram(ch);
        if (prog >= 0) originalLeadPrograms[ch] = prog;
    }
    originalsCaptured = true;
}

async function preloadBeatnikRmf() {
    try { const r = await fetch('rmf/beatnik.rmf'); if (r.ok) beatnikRmfData = await r.arrayBuffer(); } catch (e) {}
}

function playEffectRmf(data) {
    if (!player || !data) return;
    if (player._audioContext && player._audioContext.state === 'suspended') player._audioContext.resume();
    const module = player._wasmModule;
    if (!module) return;
    const ptr = module._malloc(data.byteLength);
    module.HEAPU8.set(new Uint8Array(data), ptr);
    module._BAE_WASM_LoadEffect(ptr, data.byteLength);
    module._free(ptr);
    module._BAE_WASM_PlayEffect();
    effectPlayingUntil = Date.now() + 5000;
}

function initAudioscope() {
    if (!elements.audioscopeCanvas) return;
    const container = elements.audioscopeCanvas.parentElement;
    elements.audioscopeCanvas.width = container.clientWidth;
    elements.audioscopeCanvas.height = container.clientHeight;
    audioscopeCtx = elements.audioscopeCanvas.getContext('2d');
    if (player && player.analyserLeft && player.analyserRight) {
        leftDataArray = new Uint8Array(player.analyserLeft.fftSize);
        rightDataArray = new Uint8Array(player.analyserRight.fftSize);
        startAudioscope();
    }
    elements.audioscopeCanvas.style.cursor = 'pointer';
    elements.audioscopeCanvas.addEventListener('click', toggleAudioscopeMode);
}

function toggleAudioscopeMode() { audioscopeGain = audioscopeGain === 0 ? 1 : 0; }
function startAudioscope() { if (audioscopeAnimationId) return; drawAudioscope(); }
function stopAudioscope() { if (audioscopeAnimationId) { cancelAnimationFrame(audioscopeAnimationId); audioscopeAnimationId = null; } }

function drawAudioscope() {
    audioscopeAnimationId = requestAnimationFrame(drawAudioscope);
    if (!audioscopeCtx || !player || !player.analyserLeft) return;
    const canvas = elements.audioscopeCanvas;
    const width = canvas.width, height = canvas.height;
    player.analyserLeft.getByteTimeDomainData(leftDataArray);
    player.analyserRight.getByteTimeDomainData(rightDataArray);
    audioscopeCtx.fillStyle = '#000000';
    audioscopeCtx.fillRect(0, 0, width, height);

    if (audioscopeGain === 0) {
        let leftSum = 0, rightSum = 0;
        for (let i = 0; i < leftDataArray.length; i++) {
            const leftVal = (leftDataArray[i] - 128) / 128;
            const rightVal = (rightDataArray[i] - 128) / 128;
            leftSum += leftVal * leftVal;
            rightSum += rightVal * rightVal;
        }
        const leftLevel = Math.sqrt(leftSum / leftDataArray.length);
        const rightLevel = Math.sqrt(rightSum / rightDataArray.length);
        const barHeight = Math.floor(height / 2) - 1;
        const maxBarWidth = width - 4;
        audioscopeCtx.fillStyle = '#FFFFFF';
        audioscopeCtx.fillRect(2, 1, Math.min(leftLevel * 3 * maxBarWidth, maxBarWidth), barHeight);
        audioscopeCtx.fillStyle = '#FF0000';
        audioscopeCtx.fillRect(2, barHeight + 2, Math.min(rightLevel * 3 * maxBarWidth, maxBarWidth), barHeight);
    } else {
        const halfHeight = height / 2;
        const sliceWidth = width / leftDataArray.length;
        audioscopeCtx.strokeStyle = '#FFFFFF';
        audioscopeCtx.lineWidth = 1;
        audioscopeCtx.beginPath();
        for (let i = 0; i < leftDataArray.length; i++) {
            const y = (leftDataArray[i] / 255.0 * halfHeight * 0.8) + (halfHeight * 0.1);
            i === 0 ? audioscopeCtx.moveTo(i * sliceWidth, y) : audioscopeCtx.lineTo(i * sliceWidth, y);
        }
        audioscopeCtx.stroke();
        audioscopeCtx.strokeStyle = '#FF0000';
        audioscopeCtx.beginPath();
        for (let i = 0; i < rightDataArray.length; i++) {
            const y = halfHeight + (rightDataArray[i] / 255.0 * halfHeight * 0.8) + (halfHeight * 0.1);
            i === 0 ? audioscopeCtx.moveTo(i * sliceWidth, y) : audioscopeCtx.lineTo(i * sliceWidth, y);
        }
        audioscopeCtx.stroke();
    }
}

function setStatus(text, type = 'loading') {
    elements.statusText.textContent = text;
    elements.statusDot.className = 'status-dot ' + type;
}

function showLoading(show) { elements.loadingOverlay.classList.toggle('hidden', !show); }

function clickButton(btnId) {
    const btn = document.getElementById(btnId);
    if (btn) { btn.classList.add('active'); setTimeout(() => btn.classList.remove('active'), 150); }
}

async function init() {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('autostart') === '1') { startApp(); return; }
    elements.clickToStart.classList.remove('hidden');
    elements.loadingOverlay.classList.add('hidden');
    elements.clickToStart.addEventListener('click', startApp, { once: true });
}

async function startApp() {
    elements.clickToStart.classList.add('hidden');
    showLoading(true);
    try {
        if (typeof BeatnikModule === 'undefined') {
            setStatus('WASM module not found. Run build.sh first.', 'error');
            showLoading(false);
            return;
        }
        player = await BeatnikPlayer.init({ sampleRate: 44100, maxVoices: 64 });
        player.outputGain = outputGainLevel;
        player.onEnd = () => { if (currentSongData) player.play(); };
        setStatus('Loading soundbank...', 'loading');
        await autoStart();
        preloadBeatnikRmf();
    } catch (error) {
        console.error('Init error:', error);
        setStatus('Error: ' + error.message, 'error');
    }
    showLoading(false);
}

async function autoStart() {
    try {
        await player.loadSoundbank(elements.soundbankSelect.value);
        isReady = true;
        player.reverbType = 7;
        try { const r = await fetch(TELL_ME_RMF); if (r.ok) tellMeRmfData = await r.arrayBuffer(); } catch (e) {}
        try { tellMeAudio = new Audio(TELL_ME_WAV); tellMeAudio.preload = 'auto'; } catch (e) {}
        preloadAllSoundbanks();
        setStatus('Loading hyperactive.rmf...', 'loading');
        const response = await fetch(DEFAULT_SONG);
        if (response.ok) {
            currentSongData = await response.arrayBuffer();
            currentSongName = DEFAULT_SONG;
            await player.load(currentSongData);
            player.play();
            setTimeout(() => captureOriginalPrograms(), 500);
            setTimeout(() => preloadLeadInstruments(), 1000);
            initAudioscope();
            setStatus('Playing: ' + currentSongName, 'ready');
        } else {
            setStatus('Ready - Select an instrument to play', 'ready');
        }
    } catch (error) {
        console.error('Autostart error:', error);
        setStatus('Error: ' + error.message, 'error');
    }
}

async function preloadAllSoundbanks() {
    const soundbanks = ['soundbanks/patches-wtv-uncompressed.hsb', 'soundbanks/minibae-wtv_5-17-96.hsb', 'soundbanks/patchesp.hsb'];
    for (const url of soundbanks) {
        if (soundbankCache[url]) continue;
        try { const r = await fetch(url); if (r.ok) soundbankCache[url] = await r.arrayBuffer(); } catch (e) {}
    }
}

async function preloadLeadInstruments() {
    if (!player) return;
    const leadChannels = [7, 8];
    const savedPrograms = {};
    for (const ch of leadChannels) savedPrograms[ch] = player.getProgram(ch);
    for (const lead of leads) {
        if (lead.programNo >= 0) {
            for (const ch of leadChannels) player.setProgram(ch, lead.programNo);
            await new Promise(r => setTimeout(r, 150));
        }
    }
    for (const ch of leadChannels) if (savedPrograms[ch] >= 0) player.setProgram(ch, savedPrograms[ch]);
}

async function playTellMeSound() {
    if (tellMeRmfData && player) {
        try { const effectId = await player.loadEffect(tellMeRmfData); if (effectId >= 0) { player.playEffect(effectId); return; } } catch (e) {}
    }
    if (!tellMeAudio) return;
    tellMeAudio.currentTime = 0;
    tellMeAudio.play().catch(() => {});
}

async function loadSoundbank() {
    if (!player) return;
    const url = elements.soundbankSelect.value;
    const wasPlaying = player.isPlaying;
    const currentPosition = player.currentTime;
    const savedLead = currentLead;
    showLoading(true);
    setStatus('Switching soundbank...', 'loading');
    try {
        if (wasPlaying) player.stop();
        if (soundbankCache[url]) await player.loadSoundbank(soundbankCache[url]);
        else await player.loadSoundbank(url);
        isReady = true;
        player.reverbType = echoMuted ? 1 : 7;
        if (currentSongData) {
            await player.load(currentSongData);
            player.play();
            if (wasPlaying && currentPosition > 0) player.currentTime = currentPosition;
            for (const partId in trackStates) {
                const state = trackStates[partId];
                const tracks = musicalParts[partId];
                if (tracks) for (const track of tracks) {
                    if (state.muted) player.muteTrack(track, true);
                    if (state.soloed) player.soloTrack(track, true);
                }
            }
            if (savedLead > 0) {
                const program = leads[savedLead].programNo;
                if (program >= 0) { player.setProgram(7, program); player.setProgram(8, program); }
            }
            setTimeout(() => preloadLeadInstruments(), 1000);
            setStatus('Playing: ' + currentSongName, 'ready');
        } else {
            setStatus('Soundbank loaded. Select an instrument to play.', 'ready');
        }
    } catch (error) {
        console.error('Soundbank error:', error);
        setStatus('Failed to load soundbank: ' + error.message, 'error');
    }
    showLoading(false);
}

async function loadSongFile(file) {
    if (!player || !isReady) { setStatus('Please wait for soundbank to load', 'error'); return; }
    showLoading(true);
    setStatus('Loading: ' + file.name, 'loading');
    try {
        currentSongData = await file.arrayBuffer();
        currentSongName = file.name;
        await player.load(currentSongData);
        player.play();
        setStatus('Playing: ' + file.name, 'ready');
        resetTrackStates();
    } catch (error) {
        console.error('Load error:', error);
        setStatus('Failed to load: ' + error.message, 'error');
    }
    showLoading(false);
}

async function loadSong(name) {
    if (!player || !isReady) return;
    showLoading(true);
    setStatus('Loading: ' + name + '.rmf', 'loading');
    try {
        const response = await fetch(name + '.rmf');
        if (response.ok) {
            currentSongData = await response.arrayBuffer();
            currentSongName = name + '.rmf';
            await player.load(currentSongData);
            player.play();
            setStatus('Playing: ' + currentSongName, 'ready');
            resetTrackStates();
        } else {
            setStatus('Song not found: ' + name + '.rmf', 'error');
        }
    } catch (error) {
        setStatus('Failed to load: ' + name + '.rmf', 'error');
    }
    showLoading(false);
}

function resetTrackStates() {
    for (const part in trackStates) { trackStates[part].muted = false; trackStates[part].soloed = false; updateTrackUI(part); }
}

function selectLead(leadNo) {
    if (!player || !player.isPlaying) return;
    currentLead = leadNo;
    document.querySelectorAll('.lead-option').forEach((el, i) => {
        el.classList.toggle('selected', i === leadNo);
        el.querySelector('input').checked = (i === leadNo);
    });
    const program = leads[leadNo].programNo;
    if (program === -1) {
        [7, 8].forEach(ch => { if (originalLeadPrograms[ch] !== undefined) player.setProgram(ch, originalLeadPrograms[ch]); });
        setStatus('Lead: Original', 'ready');
        return;
    }
    [7, 8].forEach(ch => player.setProgram(ch, program));
    setStatus('Lead: ' + leads[leadNo].name, 'ready');
}

function toggleMute(partId) {
    if (!player) return;
    trackStates[partId].muted = !trackStates[partId].muted;
    musicalParts[partId].forEach(track => player.muteTrack(track, trackStates[partId].muted));
    updateTrackUI(partId);
}

function toggleSolo(partId) {
    if (!player) return;
    trackStates[partId].soloed = !trackStates[partId].soloed;
    musicalParts[partId].forEach(track => player.soloTrack(track, trackStates[partId].soloed));
    updateTrackUI(partId);
}

function updateTrackUI(partId) {
    const muteBtn = document.getElementById(partId + 'MuteBtn');
    const soloBtn = document.getElementById(partId + 'SoloBtn');
    const muteCheck = document.getElementById(partId + 'MuteCheck');
    const soloCheck = document.getElementById(partId + 'SoloCheck');
    if (muteBtn) muteBtn.classList.toggle('lit', trackStates[partId].muted);
    if (soloBtn) soloBtn.classList.toggle('lit', trackStates[partId].soloed);
    if (muteCheck) muteCheck.checked = trackStates[partId].muted;
    if (soloCheck) soloCheck.checked = trackStates[partId].soloed;
}

function upAThird() { if (!player) return; if (player.transpose !== 3) { player.transpose = 3; clickButton('btnUpThird'); } }
function downAFifth() { if (!player) return; if (player.transpose !== -5) { player.transpose = -5; clickButton('btnDownFifth'); } }
function upAnOctave() { if (!player) return; if (player.transpose !== 12) { player.transpose = 12; clickButton('btnUpOctave'); } }
function tempoUp() { if (!player) return; player.tempo = Math.min(2.0, player.tempo + 0.05); clickButton('btnTempoUp'); }
function tempoDown() { if (!player) return; player.tempo = Math.max(0.5, player.tempo - 0.05); clickButton('btnTempoDown'); }
function volumeUp() { if (!player) return; if (outputGainLevel < 1.0) { outputGainLevel = Math.min(1.0, outputGainLevel + 0.1); player.outputGain = outputGainLevel; clickButton('btnVolUp'); } }
function volumeDown() { if (!player) return; if (outputGainLevel > 0) { outputGainLevel = Math.max(0, outputGainLevel - 0.1); player.outputGain = outputGainLevel; clickButton('btnVolDown'); } }

function toggleEchoMute() {
    if (!player) return;
    echoMuted = !echoMuted;
    player.reverbType = echoMuted ? 1 : 7;
    document.getElementById('btnEchoMute').classList.toggle('lit', echoMuted);
    elements.echoCheckbox.checked = echoMuted;
}

function resetMusic() {
    if (!player) return;
    outputGainLevel = 0.90;
    player.outputGain = outputGainLevel;
    player.transpose = 0;
    player.tempo = 1.0;
    echoMuted = false;
    player.reverbType = 7;
    document.getElementById('btnEchoMute').classList.remove('lit');
    elements.echoCheckbox.checked = false;
    clickButton('btnReset');
    setStatus('Reset to defaults', 'ready');
}

function setupEventListeners() {
    elements.soundbankSelect.addEventListener('change', loadSoundbank);
    elements.leadInstruments.addEventListener('click', (e) => {
        const option = e.target.closest('.lead-option');
        if (option) selectLead(parseInt(option.dataset.lead));
    });
    elements.tellMeImg.addEventListener('click', () => playTellMeSound());
    elements.echoCheckbox.addEventListener('change', toggleEchoMute);
    document.getElementById('studioLogo').addEventListener('mouseenter', () => { if (beatnikRmfData) playEffectRmf(beatnikRmfData); });
}

window.addEventListener('load', () => {
    elementIds.forEach(id => elements[id] = document.getElementById(id));
    setupEventListeners();
    init();
});
