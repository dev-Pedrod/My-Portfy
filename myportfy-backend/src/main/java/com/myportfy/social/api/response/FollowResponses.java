package com.myportfy.social.api.response;

/** DTOs de seguir/deixar de seguir: só dado público, sem e-mail. */
public final class FollowResponses {
    private FollowResponses() {}

    /** Estado após seguir/deixar de seguir, para o front reconciliar. */
    public record FollowState(String username, boolean followedByMe, long followerCount) {}
}
