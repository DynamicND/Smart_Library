package vn.smartlibrary.circulation;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import vn.smartlibrary.accounts.Accounts.User;
import vn.smartlibrary.community.CommunityController;
import vn.smartlibrary.community.CommunityService;
import vn.smartlibrary.system.LibraryErrors;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.assertj.core.api.Assertions.assertThat;

class CommunityTest extends LibraryFixture {
    private final User other = new User("R2","reader","R2");
    private MockMvc http;
    private static final String ROOT = "/api/community";
    private static final String REVIEW = """
        {"type":"REVIEW","title":"Chuyến đi của Dế Mèn","body":"Một câu chuyện về hành trình trưởng thành và những bài học từ tình bạn.","categoryId":"reading","bookIds":["B1"]}
        """;

    @BeforeEach void setup() {
        jdbc.update("INSERT INTO library_account VALUES ('R1','unused','reader','R1'),('R2','unused','reader','R2')");
        http = MockMvcBuilders.standaloneSetup(new CommunityController(community))
                .setControllerAdvice(new LibraryErrors()).build();
    }
    @org.springframework.beans.factory.annotation.Autowired CommunityService community;

    private org.springframework.test.web.servlet.ResultActions call(User user, MockHttpServletRequestBuilder req) throws Exception {
        var session = new MockHttpSession();
        session.setAttribute("libraryUser",user);
        return http.perform(req.session(session).header("X-Library-Request","1").contentType("application/json"));
    }

    private String draft() throws Exception {
        var response = call(READER,post(ROOT+"/posts").content(REVIEW)).andExpect(status().isCreated()).andReturn();
        return new com.fasterxml.jackson.databind.ObjectMapper().readTree(response.getResponse().getContentAsByteArray()).get("id").asText();
    }
    private void submit(String id) throws Exception {
        call(READER,post(ROOT+"/posts/"+id+"/submit").content("{\"version\":1}")).andExpect(status().isOk());
    }
    private void approve(String kind,String id,int version) throws Exception {
        call(STAFF,post(ROOT+"/moderation/"+kind+"/"+id+"/decision")
            .content("{\"action\":\"APPROVE\",\"version\":"+version+"}")).andExpect(status().isOk());
    }
    private String publish() throws Exception {
        var id=draft();
        submit(id);
        approve("post",id,1);
        return id;
    }

    @Test void privateDraftAndRoleChecks() throws Exception {
        var id=draft();
        http.perform(get(ROOT+"/posts")).andExpect(status().isUnauthorized());
        call(other,get(ROOT+"/posts/"+id)).andExpect(status().isNotFound());
        call(other,put(ROOT+"/posts/"+id).content(REVIEW)).andExpect(status().isNotFound());
        submit(id);
        call(READER,post(ROOT+"/moderation/post/"+id+"/decision").content("{\"action\":\"APPROVE\",\"version\":1}"))
            .andExpect(status().isForbidden());
        call(other,get(ROOT+"/posts")).andExpect(jsonPath("$.total").value(0));
    }

    @Test void officialPostsRequireStaffAndReviewNeedsBook() throws Exception {
        call(READER,post(ROOT+"/posts").content(REVIEW.replace("REVIEW","EVENT"))).andExpect(status().isForbidden());
        var id=draft();
        call(READER,put(ROOT+"/posts/"+id).content(REVIEW.replace("\"B1\"","").replace("{","{\"version\":1,")))
            .andExpect(status().isOk());
        call(READER,post(ROOT+"/posts/"+id+"/submit").content("{\"version\":2}")).andExpect(status().isBadRequest());
    }

    @Test void revisionsKeepPublishedTextUntilDecision() throws Exception {
        String id=publish();
        call(READER,put(ROOT+"/posts/"+id).content(REVIEW.replace("{","{\"version\":1,").replace("Chuyến đi","Hành trình")))
            .andExpect(status().isOk());
        call(other,get(ROOT+"/posts/"+id)).andExpect(jsonPath("$.title").value("Chuyến đi của Dế Mèn"));
        call(READER,post(ROOT+"/posts/"+id+"/submit").content("{\"version\":2}")).andExpect(status().isOk());
        call(STAFF,post(ROOT+"/moderation/post/"+id+"/decision").content("{\"action\":\"APPROVE\",\"version\":1}"))
            .andExpect(status().isConflict());
        approve("post",id,2);
        call(other,get(ROOT+"/posts/"+id)).andExpect(jsonPath("$.title").value("Hành trình của Dế Mèn"));
    }

    @Test void badgeRequiresConsentAndReturnedCopy() throws Exception {
        borrow("R1","C1");
        String id=publish();
        call(READER,put(ROOT+"/me/preferences").content("{\"alias\":\"Minh An\",\"showBadge\":true}")).andExpect(status().isOk());
        call(other,get(ROOT+"/posts/"+id)).andExpect(jsonPath("$.books[0].verified").value(false));
        library.receive(new LibraryService.ReturnInput("C1",loan().id(),"Tốt"),STAFF);
        call(other,get(ROOT+"/posts/"+id)).andExpect(jsonPath("$.books[0].verified").value(true))
            .andExpect(jsonPath("$.author").value("Minh An")).andExpect(jsonPath("$.readerId").doesNotExist());
        call(READER,put(ROOT+"/me/preferences").content("{\"alias\":\"Minh An\",\"showBadge\":false}")).andExpect(status().isOk());
        call(other,get(ROOT+"/posts/"+id)).andExpect(jsonPath("$.books[0].verified").value(false));
    }

    @Test void ratingIsUniqueAndRestrictedToReturnedTitles() throws Exception {
        String path=ROOT+"/books/B1/rating";
        call(READER,put(path).content("{\"stars\":4}")).andExpect(status().isConflict());
        borrow("R1","C1");
        library.receive(new LibraryService.ReturnInput("C1",loan().id(),"Tốt"),STAFF);
        call(READER,put(path).content("{\"stars\":6}")).andExpect(status().isBadRequest());
        for(int stars : new int[]{4,5}) call(READER,put(path).content("{\"stars\":"+stars+"}")).andExpect(status().isOk());
        call(other,get(path)).andExpect(jsonPath("$.count").value(1)).andExpect(jsonPath("$.average").value(5))
            .andExpect(jsonPath("$.myStars").doesNotExist());
        call(READER,delete(path)).andExpect(status().isNoContent());
        call(other,get(path)).andExpect(jsonPath("$.count").value(0));
    }

    @Test void interactionsAreIdempotentAndBookmarksPrivate() throws Exception {
        String id=publish();
        for(String action : new String[]{"like","bookmark"}) for(int i=0;i<2;i++)
            call(other,put(ROOT+"/posts/"+id+"/"+action).content("{\"enabled\":true}")).andExpect(status().isOk());
        call(READER,get(ROOT+"/posts/"+id)).andExpect(jsonPath("$.likes").value(1)).andExpect(jsonPath("$.bookmarked").value(false));
        call(other,get(ROOT+"/me/bookmarks")).andExpect(jsonPath("$.total").value(1));
        call(READER,delete(ROOT+"/posts/"+id).param("version","1")).andExpect(status().isNoContent());
        call(other,get(ROOT+"/me/bookmarks")).andExpect(jsonPath("$.total").value(0));
    }

    @Test void pendingCommentsArePrivateAndRepliesAreOneLevel() throws Exception {
        String id=publish();
        String route=ROOT+"/posts/"+id+"/comments";
        String comment=call(other,post(route).content("{\"body\":\"Hay quá\",\"bookIds\":[\"B1\"]}"))
            .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String parent=new com.fasterxml.jackson.databind.ObjectMapper().readTree(comment).get("id").asText();
        call(READER,get(route)).andExpect(jsonPath("$.total").value(0));
        approve("comment",parent,1);
        call(other,put(ROOT+"/comments/"+parent+"/helpful").content("{\"enabled\":true}")).andExpect(status().isForbidden());
        call(READER,post(route).content("{\"body\":\"Đồng ý\",\"parentId\":\""+parent+"\"}")).andExpect(status().isCreated());
        call(READER,get(route)).andExpect(jsonPath("$.total").value(1));
        call(other,delete(ROOT+"/comments/"+parent).param("version","1")).andExpect(status().isNoContent());
        call(READER,get(route)).andExpect(jsonPath("$.total").value(0));
    }

    @Test void spoilerIsMaskedUntilExplicitReveal() throws Exception {
        var id=draft();
        call(READER,put(ROOT+"/posts/"+id).content(REVIEW.replace("{","{\"version\":1,\"spoiler\":true,"))).andExpect(status().isOk());
        call(READER,post(ROOT+"/posts/"+id+"/submit").content("{\"version\":2}")).andExpect(status().isOk());
        approve("post",id,2);
        call(other,get(ROOT+"/posts/"+id)).andExpect(jsonPath("$.body").doesNotExist()).andExpect(jsonPath("$.books.length()").value(0));
        call(other,get(ROOT+"/posts/"+id+"/reveal")).andExpect(jsonPath("$.books[0].id").value("B1"));
        call(other,get(ROOT+"/posts").param("q","de men")).andExpect(jsonPath("$.total").value(0));
    }

    @Test void wishlistIsPrivateAndCanRemoveRetiredBooks() throws Exception {
        String route=ROOT+"/books/B1/wishlist";
        call(READER,put(route).content("{\"enabled\":true}")).andExpect(status().isOk());
        call(other,get(ROOT+"/me/wishlist")).andExpect(jsonPath("$.total").value(0));
        library.retire("B1");
        call(READER,get(ROOT+"/me/wishlist")).andExpect(jsonPath("$.items[0].active").value(false));
        call(READER,put(route).content("{\"enabled\":false}")).andExpect(status().isOk());
        call(READER,get(ROOT+"/me/wishlist")).andExpect(jsonPath("$.total").value(0));
        assertThat(library.snapshot(STAFF).loans()).isEmpty();
    }

    @Test void forbiddenReplyToReplyAndCrossThread() throws Exception {
        String post=publish();
        String route=ROOT+"/posts/"+post+"/comments";
        String parent=comment(route,null);
        approve("comment",parent,1);
        String reply=comment(route,parent);
        approve("comment",reply,1);
        call(other,post(route).content("{\"body\":\"Xin chào\",\"parentId\":\""+reply+"\"}")).andExpect(status().isBadRequest());
        call(other,post(ROOT+"/posts/"+publish()+"/comments").content("{\"body\":\"Xin chào\",\"parentId\":\""+parent+"\"}"))
            .andExpect(status().isBadRequest());
    }

    private String comment(String route,String parent) throws Exception {
        var result=call(other,post(route).content("{\"body\":\"Xin chào\""+(parent==null?"":",\"parentId\":\""+parent+"\"")+"}"))
            .andExpect(status().isCreated()).andReturn();
        return new com.fasterxml.jackson.databind.ObjectMapper().readTree(result.getResponse().getContentAsByteArray()).get("id").asText();
    }

    @Test void spoilerThreadRequiresExplicitReveal() throws Exception {
        String id=draft();
        submit(id);
        call(STAFF,post(ROOT+"/moderation/post/"+id+"/decision").content("{\"action\":\"APPROVE\",\"version\":1,\"spoiler\":true}"))
            .andExpect(status().isOk());
        String route=ROOT+"/posts/"+id+"/comments";
        String reply=comment(route,null);
        approve("comment",reply,1);
        call(other,get(route)).andExpect(jsonPath("$.total").value(0));
        call(other,get(route).param("reveal","true")).andExpect(jsonPath("$.total").value(1));
    }

    @Test void rejectedDraftCanBeEditedAndResubmitted() throws Exception {
        String id=draft();
        submit(id);
        var path=ROOT+"/moderation/post/"+id+"/decision";
        call(STAFF,post(path).content("{\"version\":1,\"action\":\"REJECT\"}")).andExpect(status().isBadRequest());
        call(STAFF,post(path).content("{\"version\":1,\"action\":\"REJECT\",\"reason\":\"Bổ sung nội dung\"}")).andExpect(status().isOk());
        call(READER,get(ROOT+"/me/posts/"+id)).andExpect(jsonPath("$.reason").value("Bổ sung nội dung"));
        call(other,get(ROOT+"/posts/"+id)).andExpect(status().isNotFound());
        call(READER,put(ROOT+"/posts/"+id).content(REVIEW.replace("{","{\"version\":1,"))).andExpect(status().isOk());
        call(READER,post(ROOT+"/posts/"+id+"/submit").content("{\"version\":2}")).andExpect(status().isOk());
        approve("post",id,2);
    }

    @Test void onlyPublishedPostsAreSearchableAndFiltersPrecedePagination() throws Exception {
        for(int i=0;i<3;i++) publish();
        draft();
        call(other,get(ROOT+"/posts").param("q","de men").param("size","2").param("page","2"))
            .andExpect(jsonPath("$.total").value(3)).andExpect(jsonPath("$.items.length()").value(1));
        call(other,get(ROOT+"/posts").param("bookId","B2")).andExpect(jsonPath("$.total").value(0));
    }

    @Test void retiredBookCannotBePublishedAfterSubmission() throws Exception {
        String id=draft();
        submit(id);
        library.retire("B1");
        call(STAFF,post(ROOT+"/moderation/post/"+id+"/decision").content("{\"action\":\"APPROVE\",\"version\":1}"))
            .andExpect(status().isBadRequest());
        call(other,get(ROOT+"/posts/"+id)).andExpect(status().isNotFound());
    }
}
