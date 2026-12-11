# Blueprint 1 – T4 simulation test log (11 Dec 2026)

Setup: Wokwi project BP1 (https://wokwi.com/projects/482225413187311617), code identical to `mq135-classroom.ino` on the site (WOKWI true, LEVEL_AMBER 1.50, LEVEL_RED 2.50, FULL_ROOM 25, CONFIRM 3). Values changed with the parts' sliders while running; results read from the Serial Monitor and the LED states. Nothing was saved during the tests in A and B; the wiring change in C was saved afterwards.

**A. Saved circuit (sensor outputs through the voltage dividers, as in the real build)**

| # | Scenario | Steps | Expected | Observed | Result |
|---|---|---|---|---|---|
| A1 | First start | Start simulation | Amber blinks, clean air recorded, then green | "First start: air the room." → "Recording clean air..." → "Clean air saved. Running."; green; air index 1.00 | Pass |
| A2 | Gas reaches the code | Gas slider 1 → 45,709 ppm (set in the page and by dragging) | Air index rises | Air index stayed 1.00 at every value | Fail (simulator) |
| A3 | Door count | A < 60 cm, then B < 60 cm | people +1 | people stayed 0 | Fail (simulator) |
| A4 | Re-record clean air | Hold button > 3 s (simulated time) | Amber blinks, new reference, green | "Recording clean air again: air the room." → "Recording clean air..." → "Clean air saved. Running."; amber blinked; green | Pass |
| A5 | DHT22 readings | Watch serial | Temperature and humidity | "nan C nan %RH" throughout | Fail |

Cause of A2/A3: Wokwi does not pass the gas sensor's analog voltage, or the ultrasonic ECHO pulse, through the 10k/20k and 1k/2k resistor dividers, so the code never sees them change. The dividers are right for the real board (5 V → 3.3 V) but stop the simulation.

**B. Same code, temporary simulation wiring (AOUT → GPIO1, ECHO A → GPIO5, ECHO B → GPIO16 directly; not saved)**

| # | Scenario | Steps | Expected | Observed | Result |
|---|---|---|---|---|---|
| B1 | Index follows gas | 631 / 1k / 2k ppm | Index rises, still green | 1.08 / 1.21 / 1.28–1.40; green | Pass |
| B2 | Green → amber | 4k ppm | Amber after 3 readings above 1.50 | Index 1.66 → 1.77, "Ventilate soon", amber LED | Pass |
| B3 | Amber → red | 16k ppm, then 100k ppm | Red above 2.50 | 16k: 1.91–2.06, amber; 100k: 5.06 → 8.04, "Open the windows now", red LED | Pass |
| B4 | Back to green | 398 ppm | Green after 3 readings | Index 11.32 → 1.81 → 1.28; green after ~5 s | Pass |
| B5 | Short spike | 100k ppm for 1.0 s, then 398 ppm | No colour change | Index peaked 1.45; LED green the whole time | Pass |
| B6 | Person enters | A < 60 cm, then B < 60 cm | people +1 | people 0 → 1 | Pass |
| B7 | Person leaves | B < 60 cm, then A < 60 cm | people −1 | people 1 → 0 | Pass |

| B8 | Full room | FULL_ROOM set to 1 for this test only (not saved), gas at 400 ppm, one person enters (A then B) | At least amber although the air is clean | Index 1.00, people 1, "Ventilate soon", amber LED | Pass |

**C. Change saved to the Wokwi project (11 Dec, approved by Mahmut)**
In the saved BP1 project the three signal wires now go straight from the sensors to the board: gas AOUT → GPIO1, HC-SR04 A ECHO → GPIO5, HC-SR04 B ECHO → GPIO16. The divider resistors stay on the breadboard (connected on the sensor side) so the drawing still shows the real build; only the wires from the divider midpoints to the GPIOs were removed. Parts and their positions are unchanged; checked after saving. Re-check on the saved wiring: gas 4k ppm → index 1.55 → 1.79, "Ventilate soon", amber (Pass). The sketch was not changed (FULL_ROOM back to 25, nothing unsaved).
On a real board the dividers are still needed: the wiring diagram PNG shows them.

**Not tested in this run**
- Midnight reference update: only runs at 00:00 (or after 24 h without Wi-Fi).
- Lab version (`mq2-lab.ino`): not run.

**Follow-ups**
- Done (see C). Add one sentence to the Application and code text: in the simulation the sensor signals go straight to the board; on a real board use the voltage dividers shown in the wiring diagram.
- DHT22 gives nan in Wokwi on the ESP32-S3: check wiring/library or note it as a simulator limitation (temperature/humidity are only logged, not used for the lights).
- Ppm values are Wokwi's MQ2 model, not real-world thresholds; the levels in the code are still placeholders.
