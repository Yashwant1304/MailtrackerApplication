package com.jassy.mailtracker.entity;

import jakarta.persistence.Column;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Field;

import static org.assertj.core.api.Assertions.assertThat;

class EmailEntityMappingTest {

    @Test
    void columnsSupportValidatedRequestLimits() throws Exception {
        Field recipient = Email.class.getDeclaredField("recipient");
        Column recipientColumn = recipient.getAnnotation(Column.class);
        assertThat(recipientColumn.length()).isEqualTo(320);

        Field body = Email.class.getDeclaredField("body");
        Column bodyColumn = body.getAnnotation(Column.class);
        assertThat(bodyColumn.columnDefinition()).isEqualTo("MEDIUMTEXT");

        Field trackingId = Email.class.getDeclaredField("trackingId");
        Column trackingIdColumn = trackingId.getAnnotation(Column.class);
        assertThat(trackingIdColumn.length()).isEqualTo(64);
        assertThat(trackingIdColumn.unique()).isTrue();
    }
}
