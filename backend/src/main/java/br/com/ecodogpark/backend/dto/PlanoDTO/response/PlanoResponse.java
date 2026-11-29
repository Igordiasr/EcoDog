package br.com.ecodogpark.backend.dto.PlanoDTO.response;

import br.com.ecodogpark.backend.enums.CategoriaServico;
import br.com.ecodogpark.backend.enums.ModalidadeServico;
import java.math.BigDecimal;

public record PlanoResponse(
        Integer id,
        String nome,
        String categoria,
        String modalidade,
        String frequencia,
        BigDecimal valor,
        Boolean status) {}
