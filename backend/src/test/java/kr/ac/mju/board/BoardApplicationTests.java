package kr.ac.mju.board;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.actuate.observability.AutoConfigureObservability;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@AutoConfigureObservability // 테스트에서도 /actuator/prometheus 활성화
class BoardApplicationTests {

    @Autowired
    MockMvc mvc;

    @Test
    void crudFlow() throws Exception {
        String body = "{\"title\":\"hello\",\"content\":\"world\",\"author\":\"me\"}";
        mvc.perform(post("/api/posts").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1));

        mvc.perform(get("/api/posts"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].title").value("hello"));

        mvc.perform(put("/api/posts/1").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"edited\",\"content\":\"c\",\"author\":\"me\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("edited"));

        mvc.perform(delete("/api/posts/1")).andExpect(status().isNoContent());
        mvc.perform(get("/api/posts/1")).andExpect(status().isNotFound());
    }

    @Test
    void validationFails() throws Exception {
        mvc.perform(post("/api/posts").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"\",\"content\":\"\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void actuatorEndpoints() throws Exception {
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
        mvc.perform(get("/actuator/prometheus")).andExpect(status().isOk());
    }
}
