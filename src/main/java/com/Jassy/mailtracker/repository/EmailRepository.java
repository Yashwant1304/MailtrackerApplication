
package com.jassy.mailtracker.repository;

import com.jassy.mailtracker.entity.Email;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmailRepository extends JpaRepository<Email, Long> {

}
