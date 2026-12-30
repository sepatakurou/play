# ゲームの画面から名前で呼ぶので、名前を変えない
-keepclassmembers class com.takrawworks.sepaktakraw.MainActivity$Bridge {
    @android.webkit.JavascriptInterface <methods>;
}
