# Baymax
 A voice and text AI assistant that helps you stay on top of job applications and assessments. Java 17, Spring Boot, MySQL.

<img width="1920" height="1140" alt="screenshot" src="https://github.com/user-attachments/assets/fb218ccb-4afb-4dc2-b306-50d8c814f760" />

## Features
- Chat by typing or speaking
- (what it does with applications)
- (what it does with assessments)
- Saves data in MySQL

## Tech stack
Java 17, Spring Boot, MySQL, OpenAI API, browser speech recognition

## Run
Needs JDK 17+, Maven and a running MySQL 8 server. The `baymax` database and tables are created on first start.

    export OPENAI_API_KEY=your-key
    export OPENAI_MODEL=a-chat-model-your-key-can-use
    export MYSQL_USER=root
    export MYSQL_PASSWORD=your-mysql-password
    mvn spring-boot:run

PowerShell: use `$env:NAME="value"` instead of `export`.
Open http://localhost:8080.

## Voice
Press the mic, speak, and Baymax sends what it heard. Use Chrome or Edge. The browser's speech
recognition may send audio to its vendor's servers, so it needs internet.

Data from the old H2 files in ./data is not copied over.
