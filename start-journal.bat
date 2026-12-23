@echo off
title medhi_jaff Journal // Local Trading Terminal
cd /d "%~dp0"
echo Starting medhi_jaff Journal on http://localhost:3456 ...
start "" "http://localhost:3456"
npm start
