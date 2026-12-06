@echo off
rem تشغيل نظام الكاشير في نافذة مستقلة (Edge أو Chrome) - لا تنقل المجلد بعد أول تشغيل
set "P=%~dp0index.html"
set "U=file:///%P:\=/%"
where msedge >nul 2>nul && (start "" msedge --app="%U%" & exit /b)
where chrome >nul 2>nul && (start "" chrome --app="%U%" & exit /b)
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app="%U%" & exit /b)
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app="%U%" & exit /b)
start "" "%P%"
