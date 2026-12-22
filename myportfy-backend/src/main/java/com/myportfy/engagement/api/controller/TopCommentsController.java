package com.myportfy.engagement.api.controller;

import com.myportfy.engagement.api.response.CommentResponse;
import com.myportfy.engagement.application.CommentQueries;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.*;

/** Previa de comentarios do feed em lote (1 query para a pagina). */
@RestController
@RequestMapping("/posts/top-comments")
public class TopCommentsController {
    private final CommentQueries service;

    public TopCommentsController(CommentQueries s) {
        service = s;
    }

    @GetMapping
    public Map<Long, CommentResponse> top(@RequestParam List<Long> ids) {
        return service.topComments(ids);
    }
}
