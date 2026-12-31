; ==============================================================================
; L-MPV Enhanced: NSIS Installer Hooks
; Interactive format association picker (Select All + Video / Audio / Disc & Playlists)
; plus silent CLI flag `/ALLASSOC` and clean uninstall.
; ==============================================================================

!include "nsDialogs.nsh"
!include "LogicLib.nsh"

Var LmpvAssocDialog
Var LmpvChkSelectAll
Var LmpvChkVideo
Var LmpvChkAudio
Var LmpvChkDisc
Var LmpvAssocVideo
Var LmpvAssocAudio
Var LmpvAssocDisc

; Detect `/ALLASSOC` in $CMDLINE without requiring extra header plugins.
!macro CHECK_ALLASSOC_FLAG
  StrCpy $R9 "0"
  ${If} $CMDLINE != ""
    Push $CMDLINE
    Push "/ALLASSOC"
    Call LmpvStrContains
    Pop $R8
    ${If} $R8 != ""
      StrCpy $R9 "1"
    ${EndIf}
  ${EndIf}
!macroend

Function LmpvStrContains
  Exch $R1 ; needle
  Exch
  Exch $R0 ; haystack
  Push $R2
  Push $R3
  Push $R4
  StrLen $R2 $R1
  StrLen $R3 $R0
  StrCpy $R4 0
  loop:
    StrCpy $R5 $R0 $R2 $R4
    StrCmp $R5 $R1 found
    IntOp $R4 $R4 + 1
    IntCmp $R4 $R3 notfound notfound loop
  found:
    StrCpy $R0 $R1
    Goto done
  notfound:
    StrCpy $R0 ""
  done:
    Pop $R4
    Pop $R3
    Pop $R2
    Pop $R1
    Exch $R0
FunctionEnd

!macro REGISTER_EXT EXT PROGID
  WriteRegStr SHCTX "Software\Classes\${EXT}\OpenWithProgids" "${PROGID}" ""
  WriteRegStr SHCTX "Software\L-MPV Enhanced\Capabilities\FileAssociations" "${EXT}" "${PROGID}"
!macroend

!macro UNREGISTER_EXT EXT PROGID
  ReadRegStr $0 SHCTX "Software\Classes\${EXT}" ""
  StrCmp $0 "${PROGID}" 0 +2
    DeleteRegValue SHCTX "Software\Classes\${EXT}" ""
  DeleteRegValue SHCTX "Software\Classes\${EXT}\OpenWithProgids" "${PROGID}"
!macroend

!macro REGISTER_VIDEO_FORMATS
  !insertmacro REGISTER_EXT ".mp4" "L-MPV.Video"
  !insertmacro REGISTER_EXT ".mkv" "L-MPV.Video"
  !insertmacro REGISTER_EXT ".avi" "L-MPV.Video"
  !insertmacro REGISTER_EXT ".mov" "L-MPV.Video"
  !insertmacro REGISTER_EXT ".webm" "L-MPV.Video"
  !insertmacro REGISTER_EXT ".ts" "L-MPV.Video"
  !insertmacro REGISTER_EXT ".m2ts" "L-MPV.Video"
  !insertmacro REGISTER_EXT ".m4v" "L-MPV.Video"
  !insertmacro REGISTER_EXT ".flv" "L-MPV.Video"
  !insertmacro REGISTER_EXT ".wmv" "L-MPV.Video"
  !insertmacro REGISTER_EXT ".3gp" "L-MPV.Video"
  !insertmacro REGISTER_EXT ".mpeg" "L-MPV.Video"
  !insertmacro REGISTER_EXT ".mpg" "L-MPV.Video"
  !insertmacro REGISTER_EXT ".vob" "L-MPV.Video"
  !insertmacro REGISTER_EXT ".ogv" "L-MPV.Video"
  !insertmacro REGISTER_EXT ".divx" "L-MPV.Video"
  !insertmacro REGISTER_EXT ".yuv" "L-MPV.Video"
!macroend

!macro REGISTER_AUDIO_FORMATS
  !insertmacro REGISTER_EXT ".mp3" "L-MPV.Audio"
  !insertmacro REGISTER_EXT ".flac" "L-MPV.Audio"
  !insertmacro REGISTER_EXT ".wav" "L-MPV.Audio"
  !insertmacro REGISTER_EXT ".aac" "L-MPV.Audio"
  !insertmacro REGISTER_EXT ".m4a" "L-MPV.Audio"
  !insertmacro REGISTER_EXT ".ogg" "L-MPV.Audio"
  !insertmacro REGISTER_EXT ".opus" "L-MPV.Audio"
  !insertmacro REGISTER_EXT ".wma" "L-MPV.Audio"
  !insertmacro REGISTER_EXT ".ac3" "L-MPV.Audio"
  !insertmacro REGISTER_EXT ".eac3" "L-MPV.Audio"
  !insertmacro REGISTER_EXT ".dts" "L-MPV.Audio"
  !insertmacro REGISTER_EXT ".dtshd" "L-MPV.Audio"
  !insertmacro REGISTER_EXT ".thd" "L-MPV.Audio"
  !insertmacro REGISTER_EXT ".mka" "L-MPV.Audio"
  !insertmacro REGISTER_EXT ".ape" "L-MPV.Audio"
  !insertmacro REGISTER_EXT ".wv" "L-MPV.Audio"
  !insertmacro REGISTER_EXT ".aiff" "L-MPV.Audio"
!macroend

!macro REGISTER_DISC_FORMATS
  !insertmacro REGISTER_EXT ".iso" "L-MPV.Playlist"
  !insertmacro REGISTER_EXT ".m3u" "L-MPV.Playlist"
  !insertmacro REGISTER_EXT ".m3u8" "L-MPV.Playlist"
  !insertmacro REGISTER_EXT ".pls" "L-MPV.Playlist"
  !insertmacro REGISTER_EXT ".xspf" "L-MPV.Playlist"
  !insertmacro REGISTER_EXT ".cue" "L-MPV.Playlist"
!macroend

!macro UNREGISTER_ALL_FORMATS
  !insertmacro UNREGISTER_EXT ".mp4" "L-MPV.Video"
  !insertmacro UNREGISTER_EXT ".mkv" "L-MPV.Video"
  !insertmacro UNREGISTER_EXT ".avi" "L-MPV.Video"
  !insertmacro UNREGISTER_EXT ".mov" "L-MPV.Video"
  !insertmacro UNREGISTER_EXT ".webm" "L-MPV.Video"
  !insertmacro UNREGISTER_EXT ".ts" "L-MPV.Video"
  !insertmacro UNREGISTER_EXT ".m2ts" "L-MPV.Video"
  !insertmacro UNREGISTER_EXT ".m4v" "L-MPV.Video"
  !insertmacro UNREGISTER_EXT ".flv" "L-MPV.Video"
  !insertmacro UNREGISTER_EXT ".wmv" "L-MPV.Video"
  !insertmacro UNREGISTER_EXT ".3gp" "L-MPV.Video"
  !insertmacro UNREGISTER_EXT ".mpeg" "L-MPV.Video"
  !insertmacro UNREGISTER_EXT ".mpg" "L-MPV.Video"
  !insertmacro UNREGISTER_EXT ".vob" "L-MPV.Video"
  !insertmacro UNREGISTER_EXT ".ogv" "L-MPV.Video"
  !insertmacro UNREGISTER_EXT ".divx" "L-MPV.Video"
  !insertmacro UNREGISTER_EXT ".yuv" "L-MPV.Video"

  !insertmacro UNREGISTER_EXT ".mp3" "L-MPV.Audio"
  !insertmacro UNREGISTER_EXT ".flac" "L-MPV.Audio"
  !insertmacro UNREGISTER_EXT ".wav" "L-MPV.Audio"
  !insertmacro UNREGISTER_EXT ".aac" "L-MPV.Audio"
  !insertmacro UNREGISTER_EXT ".m4a" "L-MPV.Audio"
  !insertmacro UNREGISTER_EXT ".ogg" "L-MPV.Audio"
  !insertmacro UNREGISTER_EXT ".opus" "L-MPV.Audio"
  !insertmacro UNREGISTER_EXT ".wma" "L-MPV.Audio"
  !insertmacro UNREGISTER_EXT ".ac3" "L-MPV.Audio"
  !insertmacro UNREGISTER_EXT ".eac3" "L-MPV.Audio"
  !insertmacro UNREGISTER_EXT ".dts" "L-MPV.Audio"
  !insertmacro UNREGISTER_EXT ".dtshd" "L-MPV.Audio"
  !insertmacro UNREGISTER_EXT ".thd" "L-MPV.Audio"
  !insertmacro UNREGISTER_EXT ".mka" "L-MPV.Audio"
  !insertmacro UNREGISTER_EXT ".ape" "L-MPV.Audio"
  !insertmacro UNREGISTER_EXT ".wv" "L-MPV.Audio"
  !insertmacro UNREGISTER_EXT ".aiff" "L-MPV.Audio"

  !insertmacro UNREGISTER_EXT ".iso" "L-MPV.Playlist"
  !insertmacro UNREGISTER_EXT ".m3u" "L-MPV.Playlist"
  !insertmacro UNREGISTER_EXT ".m3u8" "L-MPV.Playlist"
  !insertmacro UNREGISTER_EXT ".pls" "L-MPV.Playlist"
  !insertmacro UNREGISTER_EXT ".xspf" "L-MPV.Playlist"
  !insertmacro UNREGISTER_EXT ".cue" "L-MPV.Playlist"
!macroend

Function LmpvOnSelectAllClick
  Pop $0
  ${NSD_GetState} $LmpvChkSelectAll $0
  ${NSD_SetState} $LmpvChkVideo $0
  ${NSD_SetState} $LmpvChkAudio $0
  ${NSD_SetState} $LmpvChkDisc $0
FunctionEnd

Function LmpvOnCategoryClick
  Pop $0
  ${NSD_GetState} $LmpvChkVideo $1
  ${NSD_GetState} $LmpvChkAudio $2
  ${NSD_GetState} $LmpvChkDisc $3
  ${If} $1 == ${BST_CHECKED}
  ${AndIf} $2 == ${BST_CHECKED}
  ${AndIf} $3 == ${BST_CHECKED}
    ${NSD_SetState} $LmpvChkSelectAll ${BST_CHECKED}
  ${Else}
    ${NSD_SetState} $LmpvChkSelectAll ${BST_UNCHECKED}
  ${EndIf}
FunctionEnd

Function LmpvAssocPageCreate
  ; Default selections: Video + Disc & Playlists checked; Audio optional
  StrCpy $LmpvAssocVideo "1"
  StrCpy $LmpvAssocAudio "0"
  StrCpy $LmpvAssocDisc "1"

  nsDialogs::Create 1018
  Pop $LmpvAssocDialog
  ${If} $LmpvAssocDialog == error
    Abort
  ${EndIf}

  ${If} $LANGUAGE == 1049
    ${NSD_CreateLabel} 0 0 100% 24u "Выберите типы медиафайлов, которые нужно связать с L-MPV Enhanced (можно изменить позже в «Приложениях по умолчанию» Windows)."
    ${NSD_CreateCheckbox} 0 30u 100% 12u "Выбрать все форматы"
    Pop $LmpvChkSelectAll
    ${NSD_CreateCheckbox} 12u 50u 100% 12u "Видео (.mp4, .mkv, .avi, .mov, .webm, .ts, .m2ts, .wmv, .mpeg и др.)"
    Pop $LmpvChkVideo
    ${NSD_CreateCheckbox} 12u 70u 100% 12u "Аудио (.mp3, .flac, .wav, .aac, .m4a, .ogg, .opus, .ac3, .dts, .thd и др.)"
    Pop $LmpvChkAudio
    ${NSD_CreateCheckbox} 12u 90u 100% 12u "Диски и плейлисты (.iso, .m3u, .m3u8, .pls, .xspf, .cue)"
    Pop $LmpvChkDisc
  ${Else}
    ${NSD_CreateLabel} 0 0 100% 24u "Choose which media formats to associate with L-MPV Enhanced (you can change defaults later in Windows Default Apps)."
    ${NSD_CreateCheckbox} 0 30u 100% 12u "Select All Formats"
    Pop $LmpvChkSelectAll
    ${NSD_CreateCheckbox} 12u 50u 100% 12u "Video (.mp4, .mkv, .avi, .mov, .webm, .ts, .m2ts, .wmv, .mpeg, etc.)"
    Pop $LmpvChkVideo
    ${NSD_CreateCheckbox} 12u 70u 100% 12u "Audio (.mp3, .flac, .wav, .aac, .m4a, .ogg, .opus, .ac3, .dts, .thd, etc.)"
    Pop $LmpvChkAudio
    ${NSD_CreateCheckbox} 12u 90u 100% 12u "Disc & Playlists (.iso, .m3u, .m3u8, .pls, .xspf, .cue)"
    Pop $LmpvChkDisc
  ${EndIf}

  ${NSD_SetState} $LmpvChkVideo ${BST_CHECKED}
  ${NSD_SetState} $LmpvChkAudio ${BST_UNCHECKED}
  ${NSD_SetState} $LmpvChkDisc ${BST_CHECKED}
  ${NSD_SetState} $LmpvChkSelectAll ${BST_UNCHECKED}

  ${NSD_OnClick} $LmpvChkSelectAll LmpvOnSelectAllClick
  ${NSD_OnClick} $LmpvChkVideo LmpvOnCategoryClick
  ${NSD_OnClick} $LmpvChkAudio LmpvOnCategoryClick
  ${NSD_OnClick} $LmpvChkDisc LmpvOnCategoryClick

  nsDialogs::Show
FunctionEnd

Function LmpvAssocPageLeave
  ${NSD_GetState} $LmpvChkVideo $0
  ${If} $0 == ${BST_CHECKED}
    StrCpy $LmpvAssocVideo "1"
  ${Else}
    StrCpy $LmpvAssocVideo "0"
  ${EndIf}

  ${NSD_GetState} $LmpvChkAudio $0
  ${If} $0 == ${BST_CHECKED}
    StrCpy $LmpvAssocAudio "1"
  ${Else}
    StrCpy $LmpvAssocAudio "0"
  ${EndIf}

  ${NSD_GetState} $LmpvChkDisc $0
  ${If} $0 == ${BST_CHECKED}
    StrCpy $LmpvAssocDisc "1"
  ${Else}
    StrCpy $LmpvAssocDisc "0"
  ${EndIf}
FunctionEnd

; Insert the format picker page right after the hooks file is included (before InstFiles in Tauri's NSIS template).
Page custom LmpvAssocPageCreate LmpvAssocPageLeave

!macro NSIS_HOOK_PREINSTALL
  ; Initialize defaults in case of silent install
  StrCpy $LmpvAssocVideo "1"
  StrCpy $LmpvAssocAudio "0"
  StrCpy $LmpvAssocDisc "1"
!macroend

!macro NSIS_HOOK_POSTINSTALL
  !insertmacro CHECK_ALLASSOC_FLAG
  ${If} $R9 == "1"
    StrCpy $LmpvAssocVideo "1"
    StrCpy $LmpvAssocAudio "1"
    StrCpy $LmpvAssocDisc "1"
  ${ElseIf} ${Silent}
    ; During plain /S silent install without /ALLASSOC, skip changing associations
    Goto skip_file_associations
  ${EndIf}

  ${If} $LmpvAssocVideo == "0"
  ${AndIf} $LmpvAssocAudio == "0"
  ${AndIf} $LmpvAssocDisc == "0"
    Goto skip_file_associations
  ${EndIf}

  ${If} $LANGUAGE == 1049
    StrCpy $0 "Видеофайл L-MPV Enhanced"
    StrCpy $1 "Современный пространственный медиаплеер L-MPV Enhanced"
    StrCpy $2 "Аудиофайл L-MPV Enhanced"
    StrCpy $3 "Диск / Плейлист L-MPV Enhanced"
  ${Else}
    StrCpy $0 "L-MPV Enhanced Video File"
    StrCpy $1 "Modern Spatial Media Player L-MPV Enhanced"
    StrCpy $2 "L-MPV Enhanced Audio File"
    StrCpy $3 "L-MPV Enhanced Disc / Playlist"
  ${EndIf}

  ; Capabilities registration for Windows Default Apps
  WriteRegStr SHCTX "Software\L-MPV Enhanced\Capabilities" "ApplicationName" "L-MPV Enhanced"
  WriteRegStr SHCTX "Software\L-MPV Enhanced\Capabilities" "ApplicationDescription" $1
  WriteRegStr SHCTX "Software\RegisteredApplications" "L-MPV Enhanced" "Software\L-MPV Enhanced\Capabilities"

  ${If} $LmpvAssocVideo == "1"
    WriteRegStr SHCTX "Software\Classes\L-MPV.Video" "" $0
    WriteRegStr SHCTX "Software\Classes\L-MPV.Video\DefaultIcon" "" "$INSTDIR\l-mpv.exe,0"
    WriteRegStr SHCTX "Software\Classes\L-MPV.Video\shell\open\command" "" "$\"$INSTDIR\l-mpv.exe$\" $\"%1$\""
    !insertmacro REGISTER_VIDEO_FORMATS
  ${EndIf}

  ${If} $LmpvAssocAudio == "1"
    WriteRegStr SHCTX "Software\Classes\L-MPV.Audio" "" $2
    WriteRegStr SHCTX "Software\Classes\L-MPV.Audio\DefaultIcon" "" "$INSTDIR\l-mpv.exe,0"
    WriteRegStr SHCTX "Software\Classes\L-MPV.Audio\shell\open\command" "" "$\"$INSTDIR\l-mpv.exe$\" $\"%1$\""
    !insertmacro REGISTER_AUDIO_FORMATS
  ${EndIf}

  ${If} $LmpvAssocDisc == "1"
    WriteRegStr SHCTX "Software\Classes\L-MPV.Playlist" "" $3
    WriteRegStr SHCTX "Software\Classes\L-MPV.Playlist\DefaultIcon" "" "$INSTDIR\l-mpv.exe,0"
    WriteRegStr SHCTX "Software\Classes\L-MPV.Playlist\shell\open\command" "" "$\"$INSTDIR\l-mpv.exe$\" $\"%1$\""
    !insertmacro REGISTER_DISC_FORMATS
  ${EndIf}

  System::Call 'Shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'

  skip_file_associations:
  ; Persist the language selected in the NSIS installer so first launch strictly obeys it.
  IfFileExists "$INSTDIR\config\settings.json" skip_installer_lang 0
    CreateDirectory "$INSTDIR\config"
    ${If} $LANGUAGE == 1049
      StrCpy $R7 '{"ui":{"language":"ru"}}'
    ${Else}
      StrCpy $R7 '{"ui":{"language":"en"}}'
    ${EndIf}
    FileOpen $R6 "$INSTDIR\config\settings.json" w
    FileWrite $R6 $R7
    FileClose $R6
  skip_installer_lang:
!macroend

!macro NSIS_HOOK_PREUNINSTALL
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  DeleteRegKey SHCTX "Software\Classes\L-MPV.Video"
  DeleteRegKey SHCTX "Software\Classes\L-MPV.Audio"
  DeleteRegKey SHCTX "Software\Classes\L-MPV.Playlist"
  DeleteRegKey SHCTX "Software\L-MPV Enhanced"
  DeleteRegKey SHCTX "Software\L-MPV"
  DeleteRegValue SHCTX "Software\RegisteredApplications" "L-MPV Enhanced"
  DeleteRegValue SHCTX "Software\RegisteredApplications" "L-MPV"

  !insertmacro UNREGISTER_ALL_FORMATS

  System::Call 'Shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend
