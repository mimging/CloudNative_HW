package kr.ac.mju.board.post.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** 작성·수정 요청 바디 */
public record PostRequest(
        @NotBlank @Size(max = 100) String title,
        @NotBlank String content,
        @Size(max = 50) String author
) {
}
