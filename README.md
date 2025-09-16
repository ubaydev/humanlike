# Bot & Human Behavior Detector

This project is a simple **human vs bot detection script** implemented in pure JavaScript (no external libraries).  
It uses _behavioral signals_ such as cursor movement, scroll activity, keyboard input, and headless browser flags — similar to how modern CAPTCHA systems work.

---

## 🚀 Features

-   **Cursor Tracking**  
    Captures `clientX, clientY, screenX, screenY, pageX, pageY` from `mousemove` events.

-   **Randomness & Speed Analysis**  
    Calculates a score based on cursor movement patterns:

    -   Linear/rigid movement → lower score (likely bot).
    -   Random/zig-zag movement → higher score (likely human).

-   **Scroll Activity**  
    Tracks the number of `scroll` events as an indicator of human interaction.

-   **Idle Detection**  
    Measures inactivity time (no mouse, keyboard, scroll, or touch events).  
    Long idle periods reduce the score.

-   **Headless / Automation Checks**  
    Detects common automation flags:

    -   `navigator.webdriver`
    -   Empty `navigator.plugins`
    -   Empty `navigator.languages`
    -   User-Agent inconsistencies

-   **Dynamic Scoring System**  
    The score increases with human-like behavior and decreases with suspicious signals.

---

## 📂 File Structure

-   index.html # page with bot detection script
-   style.css # For styling
-   script.js # Detection Script
-   README.md # Project documentation

---

## 📖 Usage

1. Save the script into `index.html`.
2. Open it in any modern browser (Chrome, Firefox, Edge).
3. Observe the detection logs and score displayed on screen.

---

## ⚡ Scoring Logic (Example)

-   +1 point for significant mouse movement.
-   +1 point for each scroll event.
-   -10 points if idle for more than 20 seconds.
-   -20 points if `navigator.webdriver = true`.

> Higher score → more likely human.  
> Lower score → more likely bot/automation.

---

## 🛡️ Notes

-   This script is **not a replacement for official CAPTCHA systems** (like reCAPTCHA or hCaptcha).
-   Purpose: **early detection & research** of human vs bot behavior.
-   Do not rely on this as your only security mechanism.
-   For real-world use, combine with server-side validation and rate limiting.

---

## 📜 License

This project is free to use for research, education, and development purposes.  
No guarantee is provided against advanced bot evasion techniques.
