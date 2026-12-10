using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using TodoApp.Api.Contracts;

namespace TodoApp.Api.Tests;

public class TodoEndpointTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    [Fact]
    public async Task List_WhenEmpty_ReturnsEmptyArray()
    {
        await using var factory = new TodoAppFactory();
        var client = factory.CreateClient();

        var response = await client.GetAsync("/api/todos");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var todos = await response.Content.ReadFromJsonAsync<List<TodoResponse>>(JsonOptions);
        Assert.NotNull(todos);
        Assert.Empty(todos);
    }

    [Fact]
    public async Task Create_ReturnsCreatedTodoWithLocation()
    {
        await using var factory = new TodoAppFactory();
        var client = factory.CreateClient();
        var before = DateTimeOffset.UtcNow;

        var response = await client.PostAsJsonAsync("/api/todos", new { title = "  Buy milk  " });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await ReadTodo(response);
        Assert.True(created.Id > 0);
        Assert.Equal("Buy milk", created.Title);
        Assert.False(created.IsCompleted);
        Assert.Null(created.CompletedAt);
        Assert.InRange(created.CreatedAt, before.AddSeconds(-1), DateTimeOffset.UtcNow.AddSeconds(1));

        Assert.NotNull(response.Headers.Location);
        var location = response.Headers.Location.IsAbsoluteUri
            ? response.Headers.Location.AbsolutePath
            : response.Headers.Location.OriginalString;
        Assert.Equal($"/api/todos/{created.Id}", location);

        var fetched = await client.GetAsync($"/api/todos/{created.Id}");
        Assert.Equal(HttpStatusCode.OK, fetched.StatusCode);
        var stored = await ReadTodo(fetched);
        Assert.Equal(created, stored);
    }

    [Fact]
    public async Task Create_AcceptsTitleAtMaxLength()
    {
        await using var factory = new TodoAppFactory();
        var client = factory.CreateClient();
        var title = new string('a', 200);

        var response = await client.PostAsJsonAsync("/api/todos", new { title });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await ReadTodo(response);
        Assert.Equal(title, created.Title);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("\t\n")]
    public async Task Create_RejectsBlankTitle(string title)
    {
        await using var factory = new TodoAppFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/todos", new { title });

        await AssertProblem(response, HttpStatusCode.BadRequest, "Title");
    }

    [Fact]
    public async Task Create_RejectsMissingTitle()
    {
        await using var factory = new TodoAppFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/todos", new { });

        await AssertProblem(response, HttpStatusCode.BadRequest, "Title");
    }

    [Fact]
    public async Task Create_RejectsTitleOverMaxLength()
    {
        await using var factory = new TodoAppFactory();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/todos", new { title = new string('a', 201) });

        await AssertProblem(response, HttpStatusCode.BadRequest, "Title");
    }

    [Fact]
    public async Task Create_RejectsInvalidJson()
    {
        await using var factory = new TodoAppFactory();
        var client = factory.CreateClient();
        using var content = new StringContent("{", Encoding.UTF8, "application/json");

        var response = await client.PostAsync("/api/todos", content);

        await AssertProblem(response, HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Get_WhenMissing_ReturnsNotFound()
    {
        await using var factory = new TodoAppFactory();
        var client = factory.CreateClient();

        var response = await client.GetAsync("/api/todos/42");

        await AssertProblem(response, HttpStatusCode.NotFound);
        using var document = await ReadDocument(response);
        Assert.Equal("Todo not found", document.RootElement.GetProperty("title").GetString());
    }

    [Fact]
    public async Task Get_WhenIdIsNotAnInteger_ReturnsNotFound()
    {
        await using var factory = new TodoAppFactory();
        var client = factory.CreateClient();

        var response = await client.GetAsync("/api/todos/not-an-id");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task List_ReturnsNewestFirst()
    {
        await using var factory = new TodoAppFactory();
        var client = factory.CreateClient();

        var first = await CreateTodo(client, "First");
        var second = await CreateTodo(client, "Second");

        var response = await client.GetAsync("/api/todos");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var todos = await response.Content.ReadFromJsonAsync<List<TodoResponse>>(JsonOptions);
        Assert.NotNull(todos);
        Assert.Equal([second.Id, first.Id], todos.Select(todo => todo.Id));
    }

    [Fact]
    public async Task Update_ChangesTitleAndCompletion()
    {
        await using var factory = new TodoAppFactory();
        var client = factory.CreateClient();
        var created = await CreateTodo(client, "Draft");
        var before = DateTimeOffset.UtcNow;

        var response = await client.PutAsJsonAsync(
            $"/api/todos/{created.Id}",
            new { title = "  Finished draft  ", isCompleted = true });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var updated = await ReadTodo(response);
        Assert.Equal(created.Id, updated.Id);
        Assert.Equal("Finished draft", updated.Title);
        Assert.True(updated.IsCompleted);
        Assert.NotNull(updated.CompletedAt);
        Assert.InRange(updated.CompletedAt.Value, before.AddSeconds(-1), DateTimeOffset.UtcNow.AddSeconds(1));
        Assert.Equal(created.CreatedAt, updated.CreatedAt);

        var rename = await client.PutAsJsonAsync(
            $"/api/todos/{created.Id}",
            new { title = "Finished draft", isCompleted = true });
        var renamed = await ReadTodo(rename);
        Assert.Equal(updated.CompletedAt, renamed.CompletedAt);

        var reopen = await client.PutAsJsonAsync(
            $"/api/todos/{created.Id}",
            new { title = "Finished draft", isCompleted = false });
        Assert.Equal(HttpStatusCode.OK, reopen.StatusCode);
        var reopened = await ReadTodo(reopen);
        Assert.False(reopened.IsCompleted);
        Assert.Null(reopened.CompletedAt);
    }

    [Fact]
    public async Task Update_WhenMissing_ReturnsNotFound()
    {
        await using var factory = new TodoAppFactory();
        var client = factory.CreateClient();

        var response = await client.PutAsJsonAsync(
            "/api/todos/99",
            new { title = "Missing", isCompleted = false });

        await AssertProblem(response, HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Update_RejectsBlankTitle()
    {
        await using var factory = new TodoAppFactory();
        var client = factory.CreateClient();
        var created = await CreateTodo(client, "Keep me");

        var response = await client.PutAsJsonAsync(
            $"/api/todos/{created.Id}",
            new { title = "   ", isCompleted = true });

        await AssertProblem(response, HttpStatusCode.BadRequest, "Title");

        var fetched = await client.GetFromJsonAsync<TodoResponse>($"/api/todos/{created.Id}", JsonOptions);
        Assert.NotNull(fetched);
        Assert.Equal("Keep me", fetched.Title);
        Assert.False(fetched.IsCompleted);
    }

    [Fact]
    public async Task Update_RejectsMissingCompletion()
    {
        await using var factory = new TodoAppFactory();
        var client = factory.CreateClient();
        var created = await CreateTodo(client, "Keep me");

        var response = await client.PutAsJsonAsync($"/api/todos/{created.Id}", new { title = "Keep me" });

        await AssertProblem(response, HttpStatusCode.BadRequest, "IsCompleted");
    }

    [Fact]
    public async Task Delete_RemovesTodo()
    {
        await using var factory = new TodoAppFactory();
        var client = factory.CreateClient();
        var created = await CreateTodo(client, "Discard");

        var response = await client.DeleteAsync($"/api/todos/{created.Id}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);

        var fetched = await client.GetAsync($"/api/todos/{created.Id}");
        Assert.Equal(HttpStatusCode.NotFound, fetched.StatusCode);

        var listed = await client.GetFromJsonAsync<List<TodoResponse>>("/api/todos", JsonOptions);
        Assert.NotNull(listed);
        Assert.Empty(listed);
    }

    [Fact]
    public async Task Delete_WhenMissing_ReturnsNotFound()
    {
        await using var factory = new TodoAppFactory();
        var client = factory.CreateClient();

        var response = await client.DeleteAsync("/api/todos/99");

        await AssertProblem(response, HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Factories_UseSeparateDatabases()
    {
        await using var firstFactory = new TodoAppFactory();
        await using var secondFactory = new TodoAppFactory();
        var firstClient = firstFactory.CreateClient();
        var secondClient = secondFactory.CreateClient();

        var created = await firstClient.PostAsJsonAsync("/api/todos", new { title = "Only in first" });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);

        var listed = await secondClient.GetFromJsonAsync<List<TodoResponse>>("/api/todos", JsonOptions);
        Assert.NotNull(listed);
        Assert.Empty(listed);
    }

    private static async Task<TodoResponse> CreateTodo(HttpClient client, string title)
    {
        var response = await client.PostAsJsonAsync("/api/todos", new { title });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return await ReadTodo(response);
    }

    private static async Task<TodoResponse> ReadTodo(HttpResponseMessage response)
    {
        var todo = await response.Content.ReadFromJsonAsync<TodoResponse>(JsonOptions);
        Assert.NotNull(todo);
        return todo;
    }

    private static async Task AssertProblem(
        HttpResponseMessage response,
        HttpStatusCode status,
        string? errorField = null)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        using var document = await ReadDocument(response);
        Assert.Equal((int)status, document.RootElement.GetProperty("status").GetInt32());

        if (errorField is null)
        {
            return;
        }

        var errors = document.RootElement.GetProperty("errors");
        var camelField = char.ToLowerInvariant(errorField[0]) + errorField[1..];
        Assert.True(
            errors.TryGetProperty(errorField, out _) || errors.TryGetProperty(camelField, out _),
            $"Expected a validation error for {errorField}. Body: {document.RootElement}");
    }

    private static async Task<JsonDocument> ReadDocument(HttpResponseMessage response)
    {
        var json = await response.Content.ReadAsStringAsync();
        return JsonDocument.Parse(json);
    }
}
