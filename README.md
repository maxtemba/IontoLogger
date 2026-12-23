<div align="center">

<img src="screenshots/icon.png" width="88" alt="">

# IontoLogger

A small app to log iontophoresis treatments against sweating.<br>
It tells you when your next treatment is due.

[![Open the app](https://img.shields.io/badge/Open_the_app-238636?style=for-the-badge)](https://maxtemba.github.io/IontoLogger/)

<br>

<img src="screenshots/today.png" width="38%" alt="Main screen with treatments, sweatiness and the forecast">
&nbsp;&nbsp;
<img src="screenshots/settings.png" width="38%" alt="Settings with areas, devices and tracking">

</div>

<br>

> [!IMPORTANT]
> For reference and testing only. IontoLogger is a personal tracking tool, not a medical device and not medical advice. Its suggestions are estimates from your own data and can be wrong. Follow your doctor and the instructions of your device.

## Install

| iPhone | Android |
| --- | --- |
| Open the app in Safari | Open the app in Chrome |
| Tap the menu next to the address, then <kbd>Share</kbd> | Tap the menu <kbd>⋮</kbd> |
| Choose <kbd>Add to Home Screen</kbd> | Choose <kbd>Add to Home screen</kbd> |

Always open it from the Home Screen. In a browser tab your data can get lost.

## Use

1. **Treat.** Tick the box after a treatment.
2. **Rate.** Log every evening how sweaty you were, from 1 to 5. Perfect is 3.
3. **Wait for green.** After 14 days and 3 treatments the forecast starts. The card turns green when the next treatment is due.

## Questions

<details>
<summary><b>How does the forecast work?</b></summary>
<br>

It learns only from your own days. The app compares how sweaty you were with your treatments, the weather, stress and sport. So it learns how fast a treatment helps you and for how long. The next one is due just before it would get sweaty again.

No forecast is always right. In tests with simulated people it was exactly right on about 6 of 10 days. A perfect one would reach 7.

</details>

<details>
<summary><b>What happens to my data?</b></summary>
<br>

It stays on your device. No account, no tracking.

For the weather, your city goes to [Open-Meteo](https://open-meteo.com). If you use your location instead, it is rounded to about 1 km first, and [BigDataCloud](https://www.bigdatacloud.com) looks up the name of the area.

If you delete the app, your data is gone. A backup from Settings brings it back, also on a new phone.

</details>

<details>
<summary><b>Can I help?</b></summary>
<br>

Yes, with your data. <kbd>Send data</kbd> in Settings opens an email to wire_hafts_2s@icloud.com with your days. Your location and device names are not in it. I only use it to make the forecast better and delete it when you ask.

</details>

<details>
<summary><b>How is it built?</b></summary>
<br>

Plain JavaScript without a build step. The app starts in [`js/main.js`](js/main.js), the forecast is in [`js/model.js`](js/model.js). Run `npm install` once, then `npm run lint` checks the code.

</details>
