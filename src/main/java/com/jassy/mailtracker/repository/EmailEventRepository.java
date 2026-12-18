package com.jassy.mailtracker.repository;

import com.jassy.mailtracker.entity.EmailEvent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface EmailEventRepository extends JpaRepository<EmailEvent, Long> {

    List<EmailEvent> findByEmailIdOrderByOpenedAtAscIdAsc(Long emailId);
}
