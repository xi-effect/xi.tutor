; Remember the user's shortcut before the old uninstaller runs.
Var hadSovliumDesktopLink
!macro customInit
  ${if} ${isUpdated}
    !insertmacro setLinkVars
    ${if} ${FileExists} "$oldDesktopLink"
      StrCpy $hadSovliumDesktopLink "true"
    ${endIf}
  ${endIf}
!macroend

; Repair the link only if this upgrade removed it.
!macro customInstall
  ${if} ${isUpdated}
  ${andIf} $hadSovliumDesktopLink == "true"
  ${andIfNot} ${isNoDesktopShortcut}
  ${andIfNot} ${FileExists} "$newDesktopLink"
    CreateShortCut "$newDesktopLink" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
    WinShell::SetLnkAUMI "$newDesktopLink" "${APP_ID}"
    System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
  ${endIf}
!macroend
