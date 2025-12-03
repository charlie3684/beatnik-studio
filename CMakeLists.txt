cmake_minimum_required(VERSION 3.13)
project(BeatnikWebSDK C)

set(CMAKE_C_STANDARD 99)

# Path to miniBAE source (using zefie fork with 64-bit fixes and samplePtr bug fix)
set(MINIBAE_SOURCE "${CMAKE_SOURCE_DIR}/../miniBAE-zefie/minibae/src/BAE_Source")
set(MINIBAE_MPEG_SOURCE "${CMAKE_SOURCE_DIR}/../miniBAE-zefie/minibae/src/BAE_MPEG_Source_II")

# Include directories
include_directories(
    ${CMAKE_SOURCE_DIR}/include
    ${MINIBAE_SOURCE}/Common
    ${MINIBAE_SOURCE}/Platform
    ${MINIBAE_MPEG_SOURCE}
)

# miniBAE core source files (actual files from repo)
set(MINIBAE_SOURCES
    # Core synthesis
    ${MINIBAE_SOURCE}/Common/GenSynth.c
    ${MINIBAE_SOURCE}/Common/GenSynthFiltersU3232.c
    ${MINIBAE_SOURCE}/Common/GenSynthFiltersSimple.c
    ${MINIBAE_SOURCE}/Common/GenSynthInterp2U3232.c
    ${MINIBAE_SOURCE}/Common/GenSynthInterp2Simple.c
    ${MINIBAE_SOURCE}/Common/GenFiltersReverbU3232.c
    ${MINIBAE_SOURCE}/Common/GenInterp2ReverbU3232.c

    # Patch/Instrument handling
    ${MINIBAE_SOURCE}/Common/GenPatch.c
    ${MINIBAE_SOURCE}/Common/GenSample.c
    ${MINIBAE_SOURCE}/Common/SampleTools.c

    # Effects
    ${MINIBAE_SOURCE}/Common/GenReverb.c
    ${MINIBAE_SOURCE}/Common/GenReverbNew.c
    ${MINIBAE_SOURCE}/Common/GenChorus.c

    # Sequencer
    ${MINIBAE_SOURCE}/Common/GenSeq.c
    ${MINIBAE_SOURCE}/Common/GenSeqTools.c
    ${MINIBAE_SOURCE}/Common/GenSong.c

    # Audio streams and output
    ${MINIBAE_SOURCE}/Common/GenAudioStreams.c
    ${MINIBAE_SOURCE}/Common/GenOutput.c
    ${MINIBAE_SOURCE}/Common/GenSetup.c

    # File formats
    ${MINIBAE_SOURCE}/Common/GenSoundFiles.c
    ${MINIBAE_SOURCE}/Common/X_API.c

    # Compression codecs
    ${MINIBAE_SOURCE}/Common/X_IMA.c
    ${MINIBAE_SOURCE}/Common/X_Decompress.c
    ${MINIBAE_SOURCE}/Common/NewNewLZSS.c
    ${MINIBAE_SOURCE}/Common/g711.c
    ${MINIBAE_SOURCE}/Common/g721.c
    ${MINIBAE_SOURCE}/Common/g723_24.c
    ${MINIBAE_SOURCE}/Common/g723_40.c
    ${MINIBAE_SOURCE}/Common/g72x.c

    # Main API
    ${MINIBAE_SOURCE}/Common/MiniBAE.c
    ${MINIBAE_SOURCE}/Common/DriverTools.c

    # Cache
    ${MINIBAE_SOURCE}/Common/GenCache.c

    # SHA1 for zefie fork
    ${MINIBAE_SOURCE}/Common/sha1mini.c

    # MPEG decoder (minimp3-based)
    ${MINIBAE_MPEG_SOURCE}/XMPEG_minimp3_wrapper.c
    ${MINIBAE_MPEG_SOURCE}/XMPEGFilesSun.c
)

# WASM-specific sources
set(WASM_SOURCES
    ${CMAKE_SOURCE_DIR}/src/bae_wasm_api.c
    ${CMAKE_SOURCE_DIR}/src/bae_platform_wasm.c
)

if(EMSCRIPTEN)
    # Emscripten build settings
    set(CMAKE_EXECUTABLE_SUFFIX ".js")

    # Compile flags
    add_compile_options(
        -O2
        -DX_PLATFORM=12
        -DBAE_COMPLETE=1
        -DUSE_DEBUG=0
        -DUSE_CREATION_API=0
        -DUSE_MPEG_DECODER=1
        -DUSE_MINIMP3_WRAPPER=1
        # Fix for newer Emscripten which uses different macro names
        -D__EMSCRIPTEN_major__=4
        -D__EMSCRIPTEN_minor__=0
        -Wno-implicit-function-declaration
        -Wno-int-conversion
        -Wno-incompatible-pointer-types
        -Wno-pointer-sign
        -Wno-macro-redefined
    )

    # Add the main library/executable
    add_executable(beatnik
        ${MINIBAE_SOURCES}
        ${WASM_SOURCES}
    )

    # Emscripten linker flags
    set_target_properties(beatnik PROPERTIES LINK_FLAGS "\
        -s WASM=1 \
        -s ALLOW_MEMORY_GROWTH=1 \
        -s INITIAL_MEMORY=67108864 \
        -s MAXIMUM_MEMORY=536870912 \
        -s EXPORTED_FUNCTIONS=\"[\
            '_BAE_WASM_Init', \
            '_BAE_WASM_LoadSoundbank', \
            '_BAE_WASM_LoadSong', \
            '_BAE_WASM_Play', \
            '_BAE_WASM_Pause', \
            '_BAE_WASM_Resume', \
            '_BAE_WASM_Stop', \
            '_BAE_WASM_IsPlaying', \
            '_BAE_WASM_GetPosition', \
            '_BAE_WASM_SetPosition', \
            '_BAE_WASM_GetDuration', \
            '_BAE_WASM_SetVolume', \
            '_BAE_WASM_SetTempo', \
            '_BAE_WASM_SetTranspose', \
            '_BAE_WASM_MuteChannel', \
            '_BAE_WASM_MuteTrack', \
            '_BAE_WASM_SoloTrack', \
            '_BAE_WASM_GetTrackMuteStatus', \
            '_BAE_WASM_GetTrackSoloStatus', \
            '_BAE_WASM_ProgramChange', \
            '_BAE_WASM_ProgramBankChange', \
            '_BAE_WASM_GetProgram', \
            '_BAE_WASM_SetReverbType', \
            '_BAE_WASM_GenerateAudio', \
            '_BAE_WASM_GetAudioBuffer', \
            '_BAE_WASM_GetBufferFrames', \
            '_BAE_WASM_Shutdown', \
            '_BAE_WASM_GetSongInfo', \
            '_BAE_WASM_SetOutputGain', \
            '_BAE_WASM_GetOutputGain', \
            '_BAE_WASM_LoadEffect', \
            '_BAE_WASM_PlayEffect', \
            '_BAE_WASM_StopEffect', \
            '_BAE_WASM_IsEffectPlaying', \
            '_BAE_WASM_LoadSampleBank', \
            '_BAE_WASM_TriggerSample', \
            '_malloc', \
            '_free' \
        ]\" \
        -s EXPORTED_RUNTIME_METHODS=\"['ccall','cwrap','UTF8ToString','HEAPU8','HEAP16']\" \
        -s MODULARIZE=1 \
        -s EXPORT_NAME='BeatnikModule' \
        -s NO_EXIT_RUNTIME=1 \
        -s ASSERTIONS=0 \
        --no-entry \
    ")

else()
    # Native build for testing
    add_library(beatnik STATIC
        ${MINIBAE_SOURCES}
    )
endif()
