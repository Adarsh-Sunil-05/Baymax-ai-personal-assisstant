package baymax;

import com.fasterxml.jackson.databind.*;
import java.net.URI;
import java.net.http.*;
import java.sql.Date;
import java.time.LocalDate;
import java.util.*;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@SpringBootApplication
@RestController
public class BaymaxApplication {
    private final JdbcTemplate db;
    private final ObjectMapper json = new ObjectMapper();
    private final HttpClient http = HttpClient.newHttpClient();

    public BaymaxApplication(JdbcTemplate db) {
        this.db = db;
        // upgrades an existing table; fails harmlessly once the column exists
        try { db.execute("ALTER TABLE reminder ADD COLUMN due_time TIME"); }
        catch (org.springframework.dao.DataAccessException ignored) {}
    }

    public static void main(String[] args) { SpringApplication.run(BaymaxApplication.class, args); }

    record Message(String text) {}

    @GetMapping("/reminders")
    List<Map<String, Object>> reminders() {
        return db.queryForList("SELECT id AS id, title, CAST(due_date AS CHAR) AS due, TIME_FORMAT(due_time, '%H:%i') AS time "
                + "FROM reminder WHERE done = FALSE ORDER BY due_date IS NULL, due_date, due_time");
    }

    @PostMapping("/reminders/{id}/done")
    void done(@PathVariable long id) { db.update("UPDATE reminder SET done = TRUE WHERE id = ?", id); }

    @GetMapping("/messages")
    List<Map<String, Object>> messages() {
        return db.queryForList("SELECT role, content FROM (SELECT id, role, content FROM message "
                + "ORDER BY id DESC LIMIT 50) recent ORDER BY id");
    }

    @PostMapping("/chat")
    Map<String, String> chat(@RequestBody Message message) throws Exception {
        String key = System.getenv("OPENAI_API_KEY"), model = System.getenv("OPENAI_MODEL");
        if (message.text() == null || message.text().isBlank()) return Map.of("reply", "I didn't catch that.");
        if (key == null || model == null) return Map.of("reply", "Set OPENAI_API_KEY and OPENAI_MODEL, then restart me.");

        String system = "You are Baymax, a calm, kind personal assistant. Chat about any topic and help with daily "
                + "tasks and plans. Keep replies short because they are read aloud. It is now "
                + java.time.LocalDateTime.now().withNano(0) + " (" + LocalDate.now().getDayOfWeek()
                + "). Open reminders: " + json.writeValueAsString(reminders())
                + ". Reply in JSON: {\"reply\":string,\"add\":[{\"title\":string,\"due\":\"YYYY-MM-DD\" or \"\","
                + "\"time\":\"HH:mm\" or \"\"}],\"done\":[reminder ids]}. Add a reminder only when the user mentions "
                + "a task or asks for one. Never invent dates or times. Use done only when the user says it is finished.";
        // recent turns give the model context for follow-ups
        var turns = new ArrayList<Map<String, Object>>();
        turns.add(Map.of("role", "system", "content", system));
        var past = messages();
        turns.addAll(past.subList(Math.max(0, past.size() - 10), past.size()));
        turns.add(Map.of("role", "user", "content", message.text()));
        var body = Map.of("model", model, "response_format", Map.of("type", "json_object"), "messages", turns);
        var request = HttpRequest.newBuilder(URI.create("https://api.openai.com/v1/chat/completions"))
                .header("Authorization", "Bearer " + key)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)))
                .build();
        var response = http.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) return Map.of("reply", "The AI service returned error " + response.statusCode() + ".");

        JsonNode out = json.readTree(json.readTree(response.body()).at("/choices/0/message/content").asText());
        for (JsonNode item : out.path("add")) {
            String title = item.path("title").asText(), due = item.path("due").asText();
            if (title.isBlank()) continue;
            Date date = null;
            try { date = Date.valueOf(LocalDate.parse(due)); } catch (java.time.format.DateTimeParseException ignored) {}
            java.sql.Time time = null;
            try { time = java.sql.Time.valueOf(java.time.LocalTime.parse(item.path("time").asText())); }
            catch (java.time.format.DateTimeParseException ignored) {}
            db.update("INSERT INTO reminder (title, due_date, due_time) VALUES (?, ?, ?)",
                    title.substring(0, Math.min(title.length(), 200)), date, time);
        }
        for (JsonNode id : out.path("done")) done(id.asLong());
        String reply = out.path("reply").asText("Done.");
        save("user", message.text());
        save("assistant", reply);
        return Map.of("reply", reply);
    }

    private void save(String role, String content) {
        db.update("INSERT INTO message (role, content) VALUES (?, ?)", role, content);
    }
}
