from __future__ import annotations

import math
import sys
import wave
from array import array
from dataclasses import dataclass
from pathlib import Path


@dataclass
class AudioBuffer:
    sample_rate: int
    channels: list[array]

    def __post_init__(self) -> None:
        if self.sample_rate <= 0:
            raise ValueError("sample_rate must be positive")
        if len(self.channels) not in (1, 2):
            raise ValueError("AudioBuffer supports mono or stereo audio")
        if any(channel.typecode != "f" for channel in self.channels):
            raise ValueError("AudioBuffer channels must use array('f')")
        if len({len(channel) for channel in self.channels}) > 1:
            raise ValueError("All audio channels must have the same frame count")

    @property
    def frames(self) -> int:
        return len(self.channels[0])

    @property
    def duration(self) -> float:
        return self.frames / self.sample_rate


def frame_count(seconds: float, sample_rate: int) -> int:
    if seconds < 0:
        raise ValueError("duration cannot be negative")
    if sample_rate <= 0:
        raise ValueError("sample_rate must be positive")
    return int(round(seconds * sample_rate))


def silence(seconds: float, sample_rate: int, channels: int = 2) -> AudioBuffer:
    if channels not in (1, 2):
        raise ValueError("channels must be 1 or 2")
    count = frame_count(seconds, sample_rate)
    return AudioBuffer(sample_rate, [array("f", [0.0]) * count for _ in range(channels)])


def resample(audio: AudioBuffer, target_rate: int) -> AudioBuffer:
    if target_rate <= 0:
        raise ValueError("target_rate must be positive")
    if target_rate == audio.sample_rate:
        return AudioBuffer(audio.sample_rate, [array("f", channel) for channel in audio.channels])
    output_frames = frame_count(audio.duration, target_rate)
    output_channels: list[array] = []
    ratio = audio.sample_rate / target_rate
    for channel in audio.channels:
        output = array("f")
        for index in range(output_frames):
            source_position = index * ratio
            lower = min(int(source_position), max(0, audio.frames - 1))
            upper = min(lower + 1, max(0, audio.frames - 1))
            fraction = source_position - lower
            sample = channel[lower] * (1.0 - fraction) + channel[upper] * fraction
            output.append(sample)
        output_channels.append(output)
    return AudioBuffer(target_rate, output_channels)


def to_channels(audio: AudioBuffer, channels: int) -> AudioBuffer:
    if channels not in (1, 2):
        raise ValueError("channels must be 1 or 2")
    if channels == len(audio.channels):
        return AudioBuffer(audio.sample_rate, [array("f", channel) for channel in audio.channels])
    if channels == 2:
        return AudioBuffer(
            audio.sample_rate,
            [array("f", audio.channels[0]), array("f", audio.channels[0])],
        )
    left, right = audio.channels
    mono = array("f", ((a + b) * 0.5 for a, b in zip(left, right)))
    return AudioBuffer(audio.sample_rate, [mono])


def fade_in_out(
    audio: AudioBuffer,
    fade_in_seconds: float = 0.0,
    fade_out_seconds: float = 0.0,
) -> AudioBuffer:
    if fade_in_seconds < 0 or fade_out_seconds < 0:
        raise ValueError("fade durations cannot be negative")
    result = AudioBuffer(audio.sample_rate, [array("f", channel) for channel in audio.channels])
    fade_in = min(frame_count(fade_in_seconds, audio.sample_rate), audio.frames)
    fade_out = min(frame_count(fade_out_seconds, audio.sample_rate), audio.frames)
    for index in range(audio.frames):
        gain = 1.0
        if fade_in and index < fade_in:
            gain *= math.sin((index / max(1, fade_in - 1)) * math.pi / 2)
        remaining = audio.frames - 1 - index
        if fade_out and remaining < fade_out:
            gain *= math.sin((remaining / max(1, fade_out - 1)) * math.pi / 2)
        for channel in result.channels:
            channel[index] *= gain
    return result


def peak(audio: AudioBuffer) -> float:
    return max((abs(sample) for channel in audio.channels for sample in channel), default=0.0)


def normalize(audio: AudioBuffer, target_peak: float = 0.92) -> AudioBuffer:
    if not 0 < target_peak <= 1:
        raise ValueError("target_peak must be in the range (0, 1]")
    current_peak = peak(audio)
    if current_peak == 0:
        return AudioBuffer(audio.sample_rate, [array("f", channel) for channel in audio.channels])
    gain = target_peak / current_peak
    return AudioBuffer(
        audio.sample_rate,
        [array("f", (sample * gain for sample in channel)) for channel in audio.channels],
    )


def mix_into(
    destination: AudioBuffer,
    source: AudioBuffer,
    start_seconds: float = 0.0,
    gain: float = 1.0,
    pan: float = 0.0,
) -> None:
    if destination.sample_rate != source.sample_rate:
        raise ValueError("sample rates must match before mixing")
    if not math.isfinite(gain) or not -1 <= pan <= 1:
        raise ValueError("gain must be finite and pan must be between -1 and 1")
    offset = frame_count(start_seconds, destination.sample_rate)
    if offset >= destination.frames or offset + source.frames <= 0:
        return
    source_start = max(0, -offset)
    destination_start = max(0, offset)
    frames = min(source.frames - source_start, destination.frames - destination_start)
    if frames <= 0:
        return

    if len(destination.channels) == 1:
        if len(source.channels) == 1:
            sources = [(source.channels[0], gain)]
        else:
            sources = [(source.channels[0], gain * 0.5), (source.channels[1], gain * 0.5)]
        for source_channel, channel_gain in sources:
            target = destination.channels[0]
            for index in range(frames):
                target[destination_start + index] += source_channel[source_start + index] * channel_gain
        return

    if len(source.channels) == 1:
        left_gain = math.cos((pan + 1) * math.pi / 4) * gain
        right_gain = math.sin((pan + 1) * math.pi / 4) * gain
        source_channel = source.channels[0]
        left, right = destination.channels
        for index in range(frames):
            sample = source_channel[source_start + index]
            left[destination_start + index] += sample * left_gain
            right[destination_start + index] += sample * right_gain
        return

    left_gain = gain * (1 - max(0.0, pan))
    right_gain = gain * (1 + min(0.0, pan))
    source_left, source_right = source.channels
    destination_left, destination_right = destination.channels
    for index in range(frames):
        source_index = source_start + index
        destination_index = destination_start + index
        destination_left[destination_index] += source_left[source_index] * left_gain
        destination_right[destination_index] += source_right[source_index] * right_gain


def write_wav(path: str | Path, audio: AudioBuffer) -> None:
    output = Path(path)
    output.parent.mkdir(parents=True, exist_ok=True)
    pcm = array("h")
    for index in range(audio.frames):
        for channel in audio.channels:
            sample = max(-1.0, min(1.0, channel[index]))
            pcm.append(int(round(sample * 32767)))
    if sys.byteorder != "little":
        pcm.byteswap()
    with wave.open(str(output), "wb") as target:
        target.setnchannels(len(audio.channels))
        target.setsampwidth(2)
        target.setframerate(audio.sample_rate)
        target.writeframes(pcm.tobytes())


def read_wav(path: str | Path) -> AudioBuffer:
    with wave.open(str(path), "rb") as source:
        channels = source.getnchannels()
        width = source.getsampwidth()
        sample_rate = source.getframerate()
        frame_total = source.getnframes()
        if channels not in (1, 2) or width != 2 or source.getcomptype() != "NONE":
            raise ValueError("Only uncompressed 16-bit mono or stereo WAV files are supported")
        raw = array("h")
        raw.frombytes(source.readframes(frame_total))
    if sys.byteorder != "little":
        raw.byteswap()
    separated = [array("f") for _ in range(channels)]
    scale = 1 / 32768
    for frame in range(frame_total):
        base = frame * channels
        for channel in range(channels):
            separated[channel].append(raw[base + channel] * scale)
    return AudioBuffer(sample_rate, separated)
