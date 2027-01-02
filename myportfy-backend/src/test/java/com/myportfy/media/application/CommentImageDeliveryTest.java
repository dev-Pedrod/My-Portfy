package com.myportfy.media.application;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class CommentImageDeliveryTest {

    @Test
    void trocaATransformacaoSalvaPelaDerivadaDoComentario() {
        String saved = "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto:best/v1234/myportfy/POST-abc.jpg";
        assertThat(CommentImageDelivery.derive(saved))
                .isEqualTo(
                        "https://res.cloudinary.com/demo/image/upload/c_limit,w_720,h_640,f_auto,q_auto/v1234/myportfy/POST-abc.jpg");
    }

    @Test
    void insereADerivadaQuandoNaoHaTransformacaoSalva() {
        String semTransformacao = "https://res.cloudinary.com/demo/image/upload/v99/myportfy/foto.png";
        assertThat(CommentImageDelivery.derive(semTransformacao))
                .isEqualTo(
                        "https://res.cloudinary.com/demo/image/upload/c_limit,w_720,h_640,f_auto,q_auto/v99/myportfy/foto.png");
    }

    @Test
    void gifSegueAMesmaRegra() {
        String gif = "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto:best/v7/myportfy/anim.gif";
        assertThat(CommentImageDelivery.derive(gif))
                .startsWith("https://res.cloudinary.com/demo/image/upload/c_limit,w_720,h_640")
                .endsWith("/v7/myportfy/anim.gif");
    }

    @Test
    void urlDeOutroProvedorVoltaIntacta() {
        String externa = "https://cdn.exemplo.com/imagens/foto.jpg";
        assertThat(CommentImageDelivery.derive(externa)).isEqualTo(externa);
        String stub = "https://stub.local/qualquer.png";
        assertThat(CommentImageDelivery.derive(stub)).isEqualTo(stub);
    }

    @Test
    void nuloEVazioPassamDireto() {
        assertThat(CommentImageDelivery.derive(null)).isNull();
        assertThat(CommentImageDelivery.derive("")).isEqualTo("");
    }
}
