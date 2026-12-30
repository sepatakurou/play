# Android 版（お試し中）

ゲーム（1つ上のフォルダ）を、そのまま Android のアプリに入れる。**ゲーム本体（`src/`）は変えない。** 組み立てるたびに、そのときの `src/`・`data/`・`lib/`・`app/` を写すので、ゲームを直しても、ここは直さなくてよい。

| ファイル | 担当 |
|---|---|
| `app/src/main/java/…/MainActivity.java` | 画面いっぱいにゲームを出す。もどるボタン、共有、画像の保存、うしろに下げたときに止める |
| `web/app.js` | アプリの中だけで足すもの：上の道具とゲームをつなぐ、もどるボタンの行き先 |
| `web/fonts/` | 文字の部品（Google Fonts の代わりに、アプリの中に入れる）。`fonts.py` で作る |
| `app/build.gradle` | 名前（applicationId）、版の番号、ゲームの写し方 |
| `app/src/debug/` | お試し版の名前（TEST が付く）。本番とは別のアプリとして入る |

## 決まり

- `applicationId`（`com.takrawworks.sepaktakraw`）と、`MainActivity` の `HOST` は、公開したあとに変えない。変えると別のアプリになったり、コインが消えたように見えたりする。
- 本番の鍵は、このリポジトリに入れない（だれでも見られるため）。`TAKRAW_KEYSTORE` などの環境変数で渡す。
- 通信の許可（INTERNET）はもらっていない。広告や課金を入れるときに足し、プライバシーポリシーとストアの答えも直す。

## 組み立て方

Android SDK（platform 36、build-tools 36）と Java 17 以上がいる。

```bash
cd android
./gradlew assembleDebug
```

お試し版は `app/build/outputs/apk/debug/app-debug.apk` にできる。ストアに出す形は `./gradlew bundleRelease`。

## 確かめ方

ゲームの画面は、実機で確かめる。KVM のない機械（クラウドの作業場など）のエミュレータでは、何もないページでも WebView が止まるので、ゲームは開けない。全画面・共有・保存・コピー・もどるキーのように、アプリの側だけで動く所は、そこでも確かめられる。
