package com.myportfy.social.api.request;

/** Pedido de silêncio; duração ausente no corpo = permanente. */
public record MuteRequest(MuteDuration duration) {

    /** Duração do silêncio. */
    public enum MuteDuration {
        SEVEN_DAYS(7),
        THIRTY_DAYS(30),
        PERMANENT(null);

        private final Integer days;

        MuteDuration(Integer days) {
            this.days = days;
        }

        public Integer days() {
            return days;
        }
    }
}
