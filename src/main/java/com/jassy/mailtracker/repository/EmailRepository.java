package com.jassy.mailtracker.repository;

import com.jassy.mailtracker.entity.Email;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface EmailRepository extends JpaRepository<Email, Long> {

    Optional<Email> findByTrackingId(String trackingId);
}
