package vn.smartlibrary.circulation;

import java.time.LocalDate;
import java.time.ZoneId;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class ReminderJob {
    private final LibraryService service;
    public ReminderJob(LibraryService service) { this.service = service; }

    @Scheduled(cron = "0 0 8 * * *", zone = "Asia/Ho_Chi_Minh")
    public void run() {
        service.generateReminders(LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")));
    }
}
