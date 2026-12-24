package com.myportfy.engagement.api.controller;

import com.myportfy.engagement.api.response.CommentResponse;
import com.myportfy.engagement.application.CommentQueries;
import com.myportfy.engagement.application.PostCommentService;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.*;

/** Previa de comentarios do feed em lote (1 query para a pagina). */
@RestController
@RequestMapping("/posts/top-comments")
public class TopCommentsController {
    private final CommentQueries service;
    private final PostCommentService comments;

    public TopCommentsController(CommentQueries s, PostCommentService comments) {
        service = s;
        this.comments = comments;
    }

    /**
     * Os ids chegam como publicId (#569) e o mapa sai chaveado pelo
     * publicId do post de cada comentário.
     */
    @GetMapping
    public Map<String, CommentResponse> top(@RequestParam List<String> ids) {
        List<Long> resolved = ids.stream().map(comments::resolvePostId).toList();
        Map<String, CommentResponse> byPublicId = new LinkedHashMap<>();
        service.topComments(resolved)
                .values()
                .forEach(comment -> byPublicId.put(comment.postPublicId().toString(), comment));
        return byPublicId;
    }
}
