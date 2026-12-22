package com.myportfy.engagement.api;

import com.myportfy.engagement.api.InteractionDtos.CommentDto;
import com.myportfy.engagement.application.PostCommentService;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.*;

/** Previa de comentarios do feed em lote (1 query para a pagina). */
@RestController
@RequestMapping("/posts/top-comments")
public class TopCommentsController {
    private final PostCommentService service;

    public TopCommentsController(PostCommentService s) {
        service = s;
    }

    @GetMapping
    public Map<Long, CommentDto> top(@RequestParam List<Long> ids) {
        return service.topComments(ids);
    }
}
