# YRC Canteen for Android

This [Expo](https://expo.dev) app shows a canteen balance, home-screen widgets and a Thai lunch picker. The static website and Android app share the 100 suggestions in `assets/menu-data.js`. These are meal ideas. Actual stall menus can vary. Choose categories or search and select individual dishes before drawing. Filters last until you leave the picker.

## Android balance checks and notifications

The home bell opens the local inbox, newest first. Opening it marks messages read. Tap **ตั้งค่า** to adjust alerts or send a sample. A fresh install enables all three alert types and asks for Android permission on first launch where required. **โปรไฟล์** shows notification status and a master switch. Sign out there to change accounts. This removes saved credentials, balance, inbox and preferences.

Students can choose spending, top-up and low-balance alerts separately. Multiple purchases or top-ups between successful checks appear as one net change. A low-balance alert fires once when the balance falls below the threshold and resets when it recovers. Notification hours default to 07:00–16:00 Bangkok time. The end is exclusive, an earlier end spans midnight, and matching times enable all-day delivery. Outside these hours, enabled events still appear in the inbox. A requested test alert is immediate.

Background checks run only from 07:00 to 16:00 Bangkok time, even without a widget. Choose 1, 5, 15 (default), 30, 60 or 120 minutes, or off. Android can delay background checks. The 1- and 5-minute targets use delayed, network-constrained one-time WorkManager requests. Longer intervals use [periodic work](https://developer.android.com/develop/background-work/background-tasks/persistent/getting-started/define-work). While the app is visible it checks every minute at any hour. Manual refresh is always available.

The app keeps the sign-in details in Expo SecureStore on the device and sends them to the school's login page over HTTPS. Notifications are generated locally. Under **วิดเจ็ต → รายละเอียด**, turn off **ข้อความสุ่ม** to hide lunch ideas and top-up suggestions. The widget uses ฿25 for these suggestions independently of the adjustable notification threshold.

Use an Android build with the native modules. After installing dependencies, regenerate Android when changing the config plugins, then run the checks and launch the app.

```sh
npx expo prebuild --platform android
node scripts/check-sync.js
node scripts/check-menu.js
node scripts/check-widget-sizes.js
npx expo run:android
```

The sync tests simulate the school portal locally and require no student credentials.

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.

## V6 Beta APK

The website offers a separately signed beta alongside V5. The beta uses the application ID `com.anonymous.yrccanteenandroid.beta`. Existing users keep V5 and sign in again in the beta.

For a repeat build on the signing machine, run Expo prebuild as above, then run `cd android && ./gradlew :app:assembleRelease --init-script ../scripts/beta.gradle`. Verify the signing certificate and version before copying the APK into `download_file/current_version`. Use the same signing key and increase the version code for updates. The private signing directory `.yrc-signing/` is excluded from Git. Back it up securely outside the repository. Never publish its contents.
