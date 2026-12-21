#!/usr/bin/env bash
# Readies GitHub's Android emulator for the tests. Its home screen app (Pixel Launcher) often
# freezes on the runners, and Android's "isn't responding" popup then covers X-Pire. Turn off
# that launcher (the tests open X-Pire directly) and hide those popups. Test emulator only.
adb shell settings put global hide_error_dialogs 1 || true
adb shell pm disable-user --user 0 com.google.android.apps.nexuslauncher || true
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS || true
