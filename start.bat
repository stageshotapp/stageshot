@echo off
start "" http://localhost:4173
python -m http.server 4173 --directory "%~dp0"
