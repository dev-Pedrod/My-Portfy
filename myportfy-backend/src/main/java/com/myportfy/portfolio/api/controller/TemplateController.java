package com.myportfy.portfolio.api.controller;

import com.myportfy.portfolio.api.request.PortfolioPresetRequest;
import com.myportfy.portfolio.api.request.PortfolioRequest;
import com.myportfy.portfolio.api.response.PortfolioPayloadMapper;
import com.myportfy.portfolio.api.response.PortfolioPresetResponse;
import com.myportfy.portfolio.api.response.PortfolioResponse;
import com.myportfy.portfolio.application.PortfolioPresetService;
import com.myportfy.portfolio.application.PortfolioUploads;
import com.myportfy.portfolio.application.RegisterPortfolioView;
import com.myportfy.portfolio.application.TemplateService;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/templates")
public class TemplateController {

    private final TemplateService templateService;
    private final PortfolioPresetService presetService;
    private final PortfolioUploads uploads;
    private final RegisterPortfolioView registerView;

    public TemplateController(
            TemplateService templateService,
            PortfolioPresetService presetService,
            PortfolioUploads uploads,
            RegisterPortfolioView registerView) {
        this.templateService = templateService;
        this.presetService = presetService;
        this.uploads = uploads;
        this.registerView = registerView;
    }

    /** Portfólio do usuário logado (cria o padrão se ainda não existir). */
    @GetMapping("/me")
    public ResponseEntity<PortfolioResponse> getMine() {
        return ResponseEntity.ok(templateService.getOrCreateMine());
    }

    /** Salva o conteúdo completo do portfólio do usuário logado. */
    @PutMapping("/me")
    public ResponseEntity<PortfolioResponse> saveMine(@Valid @RequestBody PortfolioRequest portfolio) {
        return ResponseEntity.ok(templateService.saveMine(PortfolioPayloadMapper.toResponse(portfolio)));
    }

    /**
     * Upload da foto do portfólio (multipart, autenticado). Retorna a
     * URL hospedada sem salvar no portfólio: o front decide e persiste
     * via PUT /templates/me junto dos ajustes de zoom/posição/tamanho.
     */
    @PostMapping("/me/photo")
    public ResponseEntity<Map<String, String>> uploadPhoto(@RequestParam(name = "file") MultipartFile file) {
        return ResponseEntity.ok(Map.of("photoUrl", uploads.uploadPhoto(file)));
    }

    /**
     * Upload da logo em imagem (multipart, autenticado): PNG/JPG/WebP
     * ou SVG sanitizado no servidor. Retorna a URL hospedada sem salvar
     * no portfólio; o front persiste via PUT /templates/me.
     */
    @PostMapping("/me/logo")
    public ResponseEntity<Map<String, String>> uploadLogo(@RequestParam(name = "file") MultipartFile file) {
        return ResponseEntity.ok(Map.of("logoImageUrl", uploads.uploadLogo(file)));
    }

    /** Presets próprios da biblioteca de seções do usuário logado. */
    @GetMapping("/me/presets")
    public ResponseEntity<java.util.List<PortfolioPresetResponse>> listPresets() {
        return ResponseEntity.ok(presetService.listMine());
    }

    @PostMapping("/me/presets")
    public ResponseEntity<PortfolioPresetResponse> createPreset(@Valid @RequestBody PortfolioPresetRequest preset) {
        return ResponseEntity.status(201).body(presetService.create(PortfolioPayloadMapper.toResponse(preset)));
    }

    @DeleteMapping("/me/presets/{id}")
    public ResponseEntity<Void> deletePreset(@PathVariable String id) {
        presetService.delete(id);
        return ResponseEntity.noContent().build();
    }

    /** Portfólio público, somente leitura, pelo username do dono. */
    @GetMapping("/by-username/{username}")
    public ResponseEntity<PortfolioResponse> getByUsername(@PathVariable String username) {
        return ResponseEntity.ok(templateService.getByUsername(username));
    }

    /**
     * Beacon de visualização da página pública (#879): o cliente
     * avisa que a página foi efetivamente exibida e a visita conta
     * uma vez por visitante. Autenticação opcional (sessão válida
     * registra por conta; sem ela, pelo cookie visitor_id, emitido
     * nesta resposta quando a primeira visita chega sem ele). Sem
     * corpo e sem contador exposto: o número é interno.
     */
    @PostMapping("/{publicId}/views")
    public ResponseEntity<Void> registerView(
            @PathVariable String publicId,
            @CookieValue(name = RegisterPortfolioView.VISITOR_COOKIE, required = false) String visitorId) {
        String newVisitorId = registerView.register(publicId, visitorId);
        var response = ResponseEntity.noContent();
        if (newVisitorId != null) {
            response.header(
                    HttpHeaders.SET_COOKIE,
                    RegisterPortfolioView.visitorCookie(newVisitorId).toString());
        }
        return response.build();
    }
}
