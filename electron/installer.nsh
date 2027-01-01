; FloorWarp 安装期文件关联：安装器直接把 .sb3 交给 FloorWarp，卸载时清干净
; HKCU 路径，普通用户安装即可生效，不需要管理员

!macro customInstall
  WriteRegStr HKCU "Software\Classes\FloorWarp.Project" "" "FloorWarp 项目"
  WriteRegStr HKCU "Software\Classes\FloorWarp.Project\DefaultIcon" "" "$INSTDIR\FloorWarp.exe,0"
  WriteRegStr HKCU "Software\Classes\FloorWarp.Project\shell\open\command" "" '"$INSTDIR\FloorWarp.exe" "%1"'
  WriteRegStr HKCU "Software\Classes\.sb3\OpenWithProgids" "FloorWarp.Project" ""
  WriteRegStr HKCU "Software\Classes\.sb3" "" "FloorWarp.Project"
  WriteRegStr HKCU "Software\Classes\Applications\FloorWarp.exe\shell\open\command" "" '"$INSTDIR\FloorWarp.exe" "%1"'
  WriteRegStr HKCU "Software\Classes\Applications\FloorWarp.exe\FriendlyAppName" "" "FloorWarp"
  WriteRegStr HKCU "Software\Classes\Applications\FloorWarp.exe\SupportedTypes" ".sb3" ""
  ; 热更新默认开启，应用首启会读这个值，也可以在应用内改
  WriteRegDWORD HKCU "Software\FloorWarp" "AutoUpdate" 1
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend

!macro customUnInstall
  Delete "$DESKTOP\FloorWarp.lnk"
  Delete "$APPDATA\Microsoft\Windows\Start Menu\Programs\FloorWarp.lnk"
  DeleteRegKey HKCU "Software\Classes\FloorWarp.Project"
  DeleteRegValue HKCU "Software\Classes\.sb3\OpenWithProgids" "FloorWarp.Project"
  DeleteRegKey HKCU "Software\Classes\Applications\FloorWarp.exe"
  ReadRegStr $R9 HKCU "Software\Classes\.sb3" ""
  StrCmp $R9 "FloorWarp.Project" 0 +2
    DeleteRegValue HKCU "Software\Classes\.sb3" ""
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
  ; 静默卸载时上游偶尔漏删这条，补一刀，避免「应用和功能」里留幽灵条目
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\7cf720ce-67e9-595c-aaa1-d15bb56e441c"
!macroend
