# TurboSpoof 1.1 privacy policy

TurboSpoof shows simulated speed readings in your browser. You can run the offline simulator or change the readings displayed during a test on FAST.com, Yandex Internetometer or Speedtest by Ookla.

## What stays in your browser

- **Preferences.** Chrome stores your simulation switch, download and upload targets, rise times, ping, jitter and reading mode on this device. The theme is stored in browser local storage. If you open the standalone simulator file, it saves its own preferences in local storage.
- **Test pages.** On fast.com, www.speedtest.net and Yandex Internetometer pages on yandex.ru and yandex.com, TurboSpoof checks the domain and page path to identify supported tests. During an Ookla test, it can hold the current result path in memory to detect navigation. It does not build a browsing history.
- **Test controls and readings.** TurboSpoof checks clicks on Ookla and Yandex test pages to detect when you start or repeat a test. It detects FAST.com tests automatically. It reads the meter's displayed values, units and test status to time the simulated readings and update the display. It does not keep a click log or save the site's measurements.
- **Graphs.** When you open Graphs, the extension uses the active tab to request simulated samples from its own script. These samples stay in memory and are cleared when you reload or close the test page.

## Limited use and sharing

TurboSpoof uses this information only to display simulated readings and graphs and remember your preferences. In line with the Chrome Web Store User Data Policy and its [Limited Use requirements](https://developer.chrome.com/docs/webstore/program-policies/limited-use), TurboSpoof does not use this information for advertising, credit decisions or unrelated purposes. The developer has no access to this information through the extension.

TurboSpoof has no analytics or advertising services. It does not send your settings, page contents or graph samples to the developer or an external server. It does not sell personal data.

The site can access changes to its own page, including the simulated numbers. Each speed-test provider runs its own network test and may process your IP address and real results under its own privacy policy. FAST.com starts testing automatically. The offline simulator runs without contacting these sites.

## Your controls

Simulation is on by default. Switch off **Simulate readings** in the popup to restore the site's display. You can also manage site access in Chrome's extension settings. Remove the extension to clear its stored preferences. If you used the standalone simulator, clear its local browser storage separately.
