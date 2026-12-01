package kr.ac.mju.board.post.dto;

import kr.ac.mju.board.post.Post;

import java.time.LocalDateTime;

/** 응답 바디 (엔티티를 직접 노출하지 않음) */
public record PostResponse(
        Long id,
        String title,
        String content,
        String author,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    public static PostResponse from(Post post) {
        return new PostResponse(post.getId(), post.getTitle(), post.getContent(),
                post.getAuthor(), post.getCreatedAt(), post.getUpdatedAt());
    }
}
