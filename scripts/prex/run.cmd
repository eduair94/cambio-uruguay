@echo off
echo start >> C:\Servidor\Proyectos\prex-casa\task.log
"C:\nvm4w\nodejs\node.exe" "C:\Servidor\Proyectos\prex-casa\push.mjs" >> C:\Servidor\Proyectos\prex-casa\task.log 2>&1
echo exit=%ERRORLEVEL% >> C:\Servidor\Proyectos\prex-casa\task.log
