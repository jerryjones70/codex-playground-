"""Pythonista hand tracking placeholder using only the Python standard library.

This module documents why true real-time hand tracking cannot be achieved in
Pythonista when you are restricted to the standard library.  It provides a
`main` entry point that will raise a `NotImplementedError` with a detailed
message so that callers understand the limitation immediately.

Pythonista ships with a number of iOS specific helper modules (e.g. `objc_util`)
that could be used to bridge into AVFoundation and Vision, but those helpers are
*not* part of the CPython standard library.  Without them (or without third
party packages such as `opencv-python` or `mediapipe`) you have no access to the
camera feed nor to any high-level computer vision primitives required for hand
tracking.

The script below therefore focuses on two things:

1.  Documenting the limitation so future readers do not waste time looking for
    a pure-stdlib implementation.
2.  Sketching the architectural steps you would need to follow if you were to
    drop the "standard library only" restriction and adopt the iOS Vision
    framework via Pythonista's Objective-C bridge.

Even though the code cannot run successfully, placing this documentation in a
callable entry point allows you to reference it from the Pythonista UI or from
other automation scripts.  The error message doubles as developer-facing
instructions.
"""

from __future__ import annotations

import textwrap


def main() -> None:
    """Entry point for the (non-existent) hand tracking demo.

    Raises:
        NotImplementedError: Always raised, explaining why the task is
            impossible with the given constraints.
    """

    message = textwrap.dedent(
        """\
        Hand tracking with Pythonista cannot be implemented using only the
        Python standard library.

        The standard library does not expose any API to access the iPhone's
        cameras, nor does it provide real-time computer-vision primitives
        capable of interpreting a video feed to detect hands.  Pythonista ships
        additional helper modules such as `objc_util`, and the broader Python
        ecosystem offers libraries such as `opencv-python` or `mediapipe`, any
        of which could be used to build a working solution.  However, each of
        those options falls outside the strict "standard library only"
        constraint you requested.

        If you are able to relax that constraint, the high-level steps are:

          1. Use `objc_util` (Pythonista) or `ctypes` to access AVFoundation and
             start an `AVCaptureSession` with the back camera (`AVCaptureDevice`
             of type `.builtInWideAngleCamera` with position `.back`).
          2. Bridge into the Vision framework and configure a
             `VNDetectHumanHandPoseRequest` to analyze each frame.
          3. Process the resulting `VNHumanHandPoseObservation` objects to
             extract landmarks and render them on screen using `ui` or `scene`.

        Without those non-standard modules the best we can do is surface this
        explanatory error.
        """
    )

    raise NotImplementedError(message)


if __name__ == "__main__":
    main()
