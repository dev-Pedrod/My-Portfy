package com.myportfy.portfolio.api;

import com.myportfy.portfolio.domain.Template;
import com.myportfy.portfolio.domain.NavbarDto;
import com.myportfy.portfolio.api.PortfolioDto;
import com.myportfy.portfolio.application.PortfolioPresetService;
import com.myportfy.portfolio.application.TemplateService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@RestController
@RequestMapping("/templates")
public class TemplateController {

    private final TemplateService templateService;
    private final PortfolioPresetService presetService;

    public TemplateController(TemplateService templateService,
                              PortfolioPresetService presetService) {
        this.templateService = templateService;
        this.presetService = presetService;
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

    /**
     * Upload da foto do portfólio (multipart, autenticado). Retorna a
     * URL hospedada sem salvar no portfólio: o front decide e persiste
     * via PUT /templates/me junto dos ajustes de zoom/posição/tamanho.
     */
    @PostMapping("/me/photo")
    public ResponseEntity<Map<String, String>> uploadPhoto(
            @RequestParam(name = "file") MultipartFile file) {
        return ResponseEntity.ok(Map.of("photoUrl", templateService.uploadPhoto(file)));
    }

    /**
     * Upload da logo em imagem (multipart, autenticado): PNG/JPG/WebP
     * ou SVG sanitizado no servidor. Retorna a URL hospedada sem salvar
     * no portfólio; o front persiste via PUT /templates/me.
     */
    @PostMapping("/me/logo")
    public ResponseEntity<Map<String, String>> uploadLogo(
            @RequestParam(name = "file") MultipartFile file) {
        return ResponseEntity.ok(Map.of("logoImageUrl", templateService.uploadLogo(file)));
    }

    /** Presets próprios da biblioteca de seções do usuário logado. */
    @GetMapping("/me/presets")
    public ResponseEntity<java.util.List<PortfolioPresetDto>> listPresets() {
        return ResponseEntity.ok(presetService.listMine());
    }

    @PostMapping("/me/presets")
    public ResponseEntity<PortfolioPresetDto> createPreset(
            @Valid @RequestBody PortfolioPresetDto preset) {
        return ResponseEntity.status(201).body(presetService.create(preset));
    }

    @DeleteMapping("/me/presets/{id}")
    public ResponseEntity<Void> deletePreset(@PathVariable Long id) {
        presetService.delete(id);
        return ResponseEntity.noContent().build();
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
    public ResponseEntity<PortfolioDto> GetById(@PathVariable Long id) {
        return ResponseEntity.ok(templateService.getDtoById(id));
    }
}
