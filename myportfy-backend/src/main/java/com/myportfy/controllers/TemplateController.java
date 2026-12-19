package com.myportfy.controllers;

import com.myportfy.domain.Template;
import com.myportfy.dto.template.NavbarDto;
import com.myportfy.dto.template.PortfolioDto;
import com.myportfy.services.ITemplateService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@RestController
@RequestMapping("/templates")
public class TemplateController {

    private final ITemplateService templateService;

    public TemplateController(ITemplateService templateService) {
        this.templateService = templateService;
    }

    /** Portfólio do usuário logado (cria o padrão se ainda não existir). */
    @GetMapping("/me")
    public ResponseEntity<PortfolioDto> getMine() {
        return ResponseEntity.ok(templateService.getOrCreateMine());
    }

    /** Salva o conteúdo completo do portfólio do usuário logado. */
    @PutMapping("/me")
    public ResponseEntity<PortfolioDto> saveMine(@Valid @RequestBody PortfolioDto portfolio) {
        return ResponseEntity.ok(templateService.saveMine(portfolio));
    }

    /** Portfólio público, somente leitura, pelo username do dono. */
    @GetMapping("/by-username/{username}")
    public ResponseEntity<PortfolioDto> getByUsername(@PathVariable String username) {
        return ResponseEntity.ok(templateService.getByUsername(username));
    }

    @PostMapping
    public ResponseEntity<Void> createTemplate(@RequestBody Template object) {
        templateService.create(object);
        return ResponseEntity.created(ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(object.getId())
                .toUri()).build();
    }

    @PutMapping("/navbar")
    public ResponseEntity<Void> updateNavbar(@RequestBody NavbarDto object) {
        templateService.saveNavbar(object);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Template> GetById(@PathVariable Long id) {
        return ResponseEntity.ok(templateService.findById(id));
    }
}
