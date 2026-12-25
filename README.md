# Baymax
Voice and text assistant for daily tasks, timed reminders and conversation. Java 17, Spring Boot, MySQL.

## Run
Needs JDK 17+, Maven and a running MySQL 8 server. The `baymax` database and tables are created on first start.

    export OPENAI_API_KEY=your-key
    export OPENAI_MODEL=a-chat-model-your-key-can-use
    export MYSQL_USER=root
    export MYSQL_PASSWORD=your-mysql-password
    mvn spring-boot:run

PowerShell: use `$env:NAME="value"` instead of `export`.
Open http://localhost:8080.

## Reminders
Alerts appear while the page is open. Allow notifications when the browser asks.

## Voice
Press the mic, speak, and Baymax sends what it heard. Use Chrome or Edge. The browser's speech
recognition may send audio to its vendor's servers, so it needs internet.

Data from the old H2 files in ./data is not copied over.
