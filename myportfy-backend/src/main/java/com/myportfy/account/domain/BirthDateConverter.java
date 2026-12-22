package com.myportfy.account.domain;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Date;

/**
 * Liga o {@code birthDate} em {@link LocalDate} (data de nascimento, sem
 * hora) à coluna existente {@code birth_date timestamp(6)}, sem migration:
 * o valor gravado continua sendo o instante da meia-noite UTC da data,
 * exatamente como era quando o campo era {@link Date}. Sem o conversor, o
 * Hibernate esperaria uma coluna do tipo {@code date} e a validação de
 * schema (ddl-auto=validate) quebraria contra a coluna timestamp atual.
 */
@Converter
public class BirthDateConverter implements AttributeConverter<LocalDate, Date> {

    @Override
    public Date convertToDatabaseColumn(LocalDate attribute) {
        return attribute == null
                ? null
                : Date.from(attribute.atStartOfDay(ZoneOffset.UTC).toInstant());
    }

    @Override
    public LocalDate convertToEntityAttribute(Date dbData) {
        return dbData == null
                ? null
                : dbData.toInstant().atOffset(ZoneOffset.UTC).toLocalDate();
    }
}
