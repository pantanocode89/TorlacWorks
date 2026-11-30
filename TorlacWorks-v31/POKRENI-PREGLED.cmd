@echo off
cd /d "%~dp0"
start "TorlacWorks pregled" http://localhost:4173
node preview-server.cjs
