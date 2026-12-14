from __future__ import annotations

import math
import random
from array import array

from .dsp import AudioBuffer, frame_count


def midi_frequency(note: int) -> float:
    return 440.0 * (2 ** ((note - 69) / 12))


def soft_tone(
    frequency: float,
    duration: float,
    sample_rate: int,
    amplitude: float = 0.2,
    attack: float = 0.25,
    release: float = 0.7,
    harmonics: tuple[tuple[int, float], ...] = ((1, 1.0), (2, 0.12)),
) -> AudioBuffer:
    if frequency <= 0 or frequency >= sample_rate / 2:
        raise ValueError("frequency must be above zero and below Nyquist")
    if amplitude < 0 or not math.isfinite(amplitude):
        raise ValueError("amplitude must be finite and non-negative")
    frames = frame_count(duration, sample_rate)
    samples = array("f")
    attack_frames = min(frame_count(attack, sample_rate), frames)
    release_frames = min(frame_count(release, sample_rate), frames)
    partials = tuple(
        (frequency * harmonic, strength)
        for harmonic, strength in harmonics
        if frequency * harmonic < sample_rate / 2
    )
    for index in range(frames):
        envelope = 1.0
        if attack_frames and index < attack_frames:
            envelope *= math.sin((index / max(1, attack_frames - 1)) * math.pi / 2)
        remaining = frames - index - 1
        if release_frames and remaining < release_frames:
            envelope *= math.sin((remaining / max(1, release_frames - 1)) * math.pi / 2)
        time = index / sample_rate
        value = sum(
            math.sin(2 * math.pi * partial_frequency * time) * strength
            for partial_frequency, strength in partials
        )
        samples.append(value * amplitude * envelope)
    return AudioBuffer(sample_rate, [samples])


def sine_sweep(
    start_frequency: float,
    end_frequency: float,
    duration: float,
    sample_rate: int,
    amplitude: float = 0.2,
    release: float = 0.4,
) -> AudioBuffer:
    if min(start_frequency, end_frequency) <= 0 or max(start_frequency, end_frequency) >= sample_rate / 2:
        raise ValueError("sweep frequencies must be below Nyquist and above zero")
    frames = frame_count(duration, sample_rate)
    samples = array("f")
    for index in range(frames):
        time = index / sample_rate
        fraction = time / max(duration, 1 / sample_rate)
        phase = 2 * math.pi * (
            start_frequency * time
            + 0.5 * (end_frequency - start_frequency) * time * fraction
        )
        remaining = frames - index - 1
        fade = math.sin((remaining / max(1, frame_count(release, sample_rate) - 1)) * math.pi / 2)
        envelope = min(1.0, fade) if remaining < frame_count(release, sample_rate) else 1.0
        samples.append(math.sin(phase) * amplitude * envelope)
    return AudioBuffer(sample_rate, [samples])


def filtered_noise(
    duration: float,
    sample_rate: int,
    rng: random.Random,
    amplitude: float = 0.08,
    cutoff_hz: float = 900,
    attack: float = 0.8,
    release: float = 1.2,
) -> AudioBuffer:
    frames = frame_count(duration, sample_rate)
    alpha = 1 - math.exp(-2 * math.pi * min(cutoff_hz, sample_rate * 0.45) / sample_rate)
    attack_frames = min(frame_count(attack, sample_rate), frames)
    release_frames = min(frame_count(release, sample_rate), frames)
    samples = array("f")
    filtered = 0.0
    for index in range(frames):
        filtered += alpha * (rng.uniform(-1.0, 1.0) - filtered)
        envelope = 1.0
        if attack_frames and index < attack_frames:
            envelope *= math.sin((index / max(1, attack_frames - 1)) * math.pi / 2)
        remaining = frames - index - 1
        if release_frames and remaining < release_frames:
            envelope *= math.sin((remaining / max(1, release_frames - 1)) * math.pi / 2)
        samples.append(filtered * amplitude * envelope)
    return AudioBuffer(sample_rate, [samples])
