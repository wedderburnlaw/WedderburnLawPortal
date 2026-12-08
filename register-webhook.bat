@echo off
setlocal enabledelayedexpansion

echo ==============================================
echo SMSGate Webhook Registration Tool
echo ==============================================
echo.

set /p PHONE_IP="1. Enter your phone's Local IP Address (e.g. 192.168.1.50): "
set /p SMS_USER="2. Enter your SMSGate API Username: "
set /p SMS_PASS="3. Enter your SMSGate API Password: "

echo.
echo Registering webhook on http://%PHONE_IP%:8080...

powershell -Command "$user = '%SMS_USER%'; $pass = '%SMS_PASS%'; $pair = \"$($user):$($pass)\"; $encoded = [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes($pair)); $headers = @{ Authorization = \"Basic $encoded\"; 'Content-Type' = 'application/json' }; $body = '{ \"id\": \"opt-out-webhook\", \"url\": \"https://seventy1.net/api/sms-webhook\", \"event\": \"sms:received\" }'; try { Invoke-RestMethod -Uri 'http://%PHONE_IP%:8080/webhooks' -Method Post -Headers $headers -Body $body; Write-Host 'SUCCESS! Webhook registered.' -ForegroundColor Green } catch { Write-Host 'FAILED:' $_.Exception.Message -ForegroundColor Red }"

echo.
pause
